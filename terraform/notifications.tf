############ "Video created" email notifications ############
#
# The site POSTs {shape, length, format} to the HTTP API after each successful export.
# A Lambda validates it and publishes to an SNS topic, which emails the owner.
# The email subscription is managed outside Terraform so the address stays out of this
# public repo:
#   aws sns subscribe --region eu-west-1 --protocol email \
#     --topic-arn <video_created_topic_arn output> --notification-endpoint <address>

# The CI role gains Lambda/API Gateway/SNS/Logs permissions in iam.tf during the same
# apply; give IAM a moment to propagate before creating resources that need them.
resource "time_sleep" "wait_for_ci_role_policies" {
  depends_on      = [aws_iam_role.github_actions_role]
  create_duration = "30s"
}

resource "aws_sns_topic" "video_created" {
  name       = "${local.project_name}-video-created"
  tags       = local.common_tags
  depends_on = [time_sleep.wait_for_ci_role_policies]
}

# Lambda

data "archive_file" "video_created" {
  type        = "zip"
  source_file = "${path.module}/lambda/video-created/index.mjs"
  output_path = "${path.module}/.build/video-created.zip"
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "video_created_lambda" {
  name               = "${local.project_name}-video-created-lambda"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
  tags               = local.common_tags
}

resource "aws_iam_role_policy_attachment" "video_created_logs" {
  role       = aws_iam_role.video_created_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "video_created_publish" {
  name = "publish-video-created"
  role = aws_iam_role.video_created_lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "sns:Publish"
      Resource = aws_sns_topic.video_created.arn
    }]
  })
}

resource "aws_cloudwatch_log_group" "video_created" {
  name              = "/aws/lambda/${local.project_name}-video-created"
  retention_in_days = 14
  tags              = local.common_tags
  depends_on        = [time_sleep.wait_for_ci_role_policies]
}

resource "aws_lambda_function" "video_created" {
  function_name    = "${local.project_name}-video-created"
  role             = aws_iam_role.video_created_lambda.arn
  runtime          = "nodejs20.x"
  handler          = "index.handler"
  filename         = data.archive_file.video_created.output_path
  source_code_hash = data.archive_file.video_created.output_base64sha256
  timeout          = 5
  memory_size      = 128

  # One instance at most, so the in-function hourly email cap holds.
  reserved_concurrent_executions = 1

  environment {
    variables = {
      TOPIC_ARN = aws_sns_topic.video_created.arn
    }
  }

  tags       = local.common_tags
  depends_on = [aws_cloudwatch_log_group.video_created, time_sleep.wait_for_ci_role_policies]
}

# HTTP API

resource "aws_apigatewayv2_api" "events" {
  name          = "${local.project_name}-events"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = ["https://www.${local.domain_name}"]
    allow_methods = ["POST"]
    allow_headers = ["content-type"]
    max_age       = 86400
  }

  tags       = local.common_tags
  depends_on = [time_sleep.wait_for_ci_role_policies]
}

resource "aws_apigatewayv2_integration" "video_created" {
  api_id                 = aws_apigatewayv2_api.events.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.video_created.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "video_created" {
  api_id    = aws_apigatewayv2_api.events.id
  route_key = "POST /videos"
  target    = "integrations/${aws_apigatewayv2_integration.video_created.id}"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.events.id
  name        = "$default"
  auto_deploy = true

  # Real traffic is a request per exported video; anything faster is abuse.
  default_route_settings {
    throttling_burst_limit = 5
    throttling_rate_limit  = 1
  }

  tags = local.common_tags
}

resource "aws_lambda_permission" "api_invoke_video_created" {
  statement_id  = "AllowApiGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.video_created.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.events.execution_arn}/*/*/videos"
}

output "video_created_endpoint" {
  description = "URL the site POSTs to after each export"
  value       = "${aws_apigatewayv2_stage.default.invoke_url}videos"
}

output "video_created_topic_arn" {
  description = "SNS topic to subscribe an email address to"
  value       = aws_sns_topic.video_created.arn
}
