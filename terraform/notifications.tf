############ Daily summary email ############
#
# The site POSTs {shape, length, format} to the HTTP API after each successful export.
# The video-created Lambda validates it and stores it in DynamoDB (kept 30 days). Each
# morning the daily-summary Lambda reads the previous UK day and emails an HTML summary
# through SES, sent from summary@vinsp.in.
#
# The recipient is kept out of this public repo, in an SSM parameter set by hand. While
# SES is in sandbox mode the recipient must also be a verified identity:
#   aws sesv2 create-email-identity --region eu-west-1 --email-identity <address>
#   aws ssm put-parameter --region eu-west-1 --type String \
#     --name /vinspin/summary-recipient --value <address>

# The CI role gained Lambda/API Gateway/SNS/Logs permissions in iam.tf during the same
# apply; it gave IAM a moment to propagate before creating resources that need them.
resource "time_sleep" "wait_for_ci_role_policies" {
  depends_on      = [aws_iam_role.github_actions_role]
  create_duration = "30s"
}

# The daily summary added DynamoDB, SES and EventBridge permissions to the CI role (iam.tf).
# Same again: let them propagate before creating those resources.
resource "time_sleep" "wait_for_summary_policies" {
  depends_on      = [aws_iam_role_policy.github_actions_daily_summary]
  create_duration = "30s"
}

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  summary_from_address        = "summary@${local.domain_name}"
  summary_recipient_parameter = "/${local.project_name}/summary-recipient"
}

# Storage

resource "aws_dynamodb_table" "videos" {
  name         = "${local.project_name}-videos"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "day"
  range_key    = "id"

  attribute {
    name = "day"
    type = "S"
  }
  attribute {
    name = "id"
    type = "S"
  }

  ttl {
    attribute_name = "expires"
    enabled        = true
  }

  tags       = local.common_tags
  depends_on = [time_sleep.wait_for_summary_policies]
}

# Sending domain: SES signs with DKIM keys published in the vinsp.in zone.

data "aws_route53_zone" "main" {
  name = local.root_domain_name
}

resource "aws_sesv2_email_identity" "domain" {
  email_identity = local.domain_name
  tags           = local.common_tags
  depends_on     = [time_sleep.wait_for_summary_policies]
}

resource "aws_route53_record" "ses_dkim" {
  count   = 3
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "${aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens[count.index]}._domainkey.${local.domain_name}"
  type    = "CNAME"
  ttl     = 1800
  records = ["${aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens[count.index]}.dkim.amazonses.com"]
}

# Lambdas

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

## video-created: stores each export

data "archive_file" "video_created" {
  type        = "zip"
  source_file = "${path.module}/lambda/video-created/index.mjs"
  output_path = "${path.module}/.build/video-created.zip"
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

resource "aws_iam_role_policy" "video_created_store" {
  name = "store-video"
  role = aws_iam_role.video_created_lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "dynamodb:PutItem"
      Resource = aws_dynamodb_table.videos.arn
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

  # No reserved concurrency: this account's limit is 10, the minimum AWS keeps unreserved.

  environment {
    variables = {
      TABLE_NAME = aws_dynamodb_table.videos.name
    }
  }

  tags       = local.common_tags
  depends_on = [aws_cloudwatch_log_group.video_created, time_sleep.wait_for_ci_role_policies]
}

## daily-summary: emails yesterday's numbers

data "archive_file" "daily_summary" {
  type        = "zip"
  source_dir  = "${path.module}/lambda/daily-summary"
  excludes    = ["preview.mjs"]
  output_path = "${path.module}/.build/daily-summary.zip"
}

resource "aws_iam_role" "daily_summary_lambda" {
  name               = "${local.project_name}-daily-summary-lambda"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
  tags               = local.common_tags
}

resource "aws_iam_role_policy_attachment" "daily_summary_logs" {
  role       = aws_iam_role.daily_summary_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "daily_summary" {
  name = "read-videos-and-send-summary"
  role = aws_iam_role.daily_summary_lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "dynamodb:Query"
        Resource = aws_dynamodb_table.videos.arn
      },
      {
        Effect   = "Allow"
        Action   = "ssm:GetParameter"
        Resource = "arn:aws:ssm:${data.aws_region.current.name}:${data.aws_caller_identity.current.account_id}:parameter${local.summary_recipient_parameter}"
      },
      {
        # The recipient's identity ARN isn't known here, so allow any identity but pin the sender.
        Effect    = "Allow"
        Action    = "ses:SendEmail"
        Resource  = "*"
        Condition = { StringEquals = { "ses:FromAddress" = local.summary_from_address } }
      },
    ]
  })
}

resource "aws_cloudwatch_log_group" "daily_summary" {
  name              = "/aws/lambda/${local.project_name}-daily-summary"
  retention_in_days = 14
  tags              = local.common_tags
  depends_on        = [time_sleep.wait_for_summary_policies]
}

resource "aws_lambda_function" "daily_summary" {
  function_name    = "${local.project_name}-daily-summary"
  role             = aws_iam_role.daily_summary_lambda.arn
  runtime          = "nodejs20.x"
  handler          = "index.handler"
  filename         = data.archive_file.daily_summary.output_path
  source_code_hash = data.archive_file.daily_summary.output_base64sha256
  timeout          = 30
  memory_size      = 256

  environment {
    variables = {
      TABLE_NAME          = aws_dynamodb_table.videos.name
      FROM_ADDRESS        = "VinSpin <${local.summary_from_address}>"
      RECIPIENT_PARAMETER = local.summary_recipient_parameter
    }
  }

  tags       = local.common_tags
  depends_on = [aws_cloudwatch_log_group.daily_summary]
}

# 07:00 UTC: 07:00 in the UK in winter, 08:00 in summer.
resource "aws_cloudwatch_event_rule" "daily_summary" {
  name                = "${local.project_name}-daily-summary"
  description         = "Email yesterday's VinSpin summary"
  schedule_expression = "cron(0 7 * * ? *)"
  tags                = local.common_tags
  depends_on          = [time_sleep.wait_for_summary_policies]
}

resource "aws_cloudwatch_event_target" "daily_summary" {
  rule = aws_cloudwatch_event_rule.daily_summary.name
  arn  = aws_lambda_function.daily_summary.arn
}

resource "aws_lambda_permission" "events_invoke_daily_summary" {
  statement_id  = "AllowEventBridgeInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.daily_summary.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.daily_summary.arn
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
