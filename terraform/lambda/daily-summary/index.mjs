// Runs each morning: reads yesterday's videos from DynamoDB and emails the owner an HTML
// summary through SES. Quiet days (no videos) send nothing.
//
// To resend or test a particular day, invoke it with {"day": "YYYY-MM-DD"}.
import { DynamoDBClient, QueryCommand } from '@aws-sdk/client-dynamodb';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';
import { renderSummary, shiftDay } from './email.mjs';

const db = new DynamoDBClient({});
const ses = new SESv2Client({});
const ssm = new SSMClient({});

const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' });
const ukHour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' });

async function videosOn(day) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: process.env.TABLE_NAME,
        KeyConditionExpression: '#day = :day',
        ExpressionAttributeNames: { '#day': 'day' },
        ExpressionAttributeValues: { ':day': { S: day } },
        ExclusiveStartKey,
      })
    );
    items.push(...page.Items);
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  return items.map((item) => ({
    shape: item.shape.S,
    length: Number(item.length.N),
    format: item.format.S,
    hour: Number(ukHour.format(new Date(item.id.S.split('#')[0]))),
  }));
}

export const handler = async (event = {}) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(event.day ?? '') ? event.day : shiftDay(ukDay.format(new Date()), -1);
  const week = Array.from({ length: 7 }, (_, i) => shiftDay(day, i - 6));
  const perDay = await Promise.all(week.map(videosOn));
  const records = perDay[perDay.length - 1];

  if (records.length === 0) {
    console.log(`No videos on ${day}; nothing to send`);
    return { day, sent: false };
  }

  const history = week.map((d, i) => ({ day: d, count: perDay[i].length }));
  const { subject, html, text } = renderSummary({ day, records, history });

  const { Parameter } = await ssm.send(new GetParameterCommand({ Name: process.env.RECIPIENT_PARAMETER }));
  await ses.send(
    new SendEmailCommand({
      FromEmailAddress: process.env.FROM_ADDRESS,
      Destination: { ToAddresses: [Parameter.Value] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: 'UTF-8' },
          Body: { Html: { Data: html, Charset: 'UTF-8' }, Text: { Data: text, Charset: 'UTF-8' } },
        },
      },
    })
  );

  console.log(`Sent summary for ${day}: ${records.length} videos`);
  return { day, sent: true, videos: records.length };
};
