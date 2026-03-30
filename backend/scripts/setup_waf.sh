#!/bin/bash
# Hibacu — WAF Configuration for AWS WAF
# Run this script to set up AWS WAF rules for protection

set -e

if [ -z "$1" ]; then
    echo "Usage: $0 <aws-region>"
    echo "Example: $0 us-east-1"
    exit 1
fi

REGION=$1
LOG_BUCKET="hibacu-waf-logs"

echo "Creating AWS WAF rules for Hibacu..."

aws wafv2 create-rule-group \
    --name "HibacuProtectionRules" \
    --capacity 250 \
    --scope CLOUDFRONT \
    --region "$REGION" \
    --rules '[
        {
            "Name": "AWSManagedRulesCommonRuleSet",
            "Priority": 0,
            "Statement": {
                "ManagedRuleGroupStatement": {
                    "VendorName": "AWS",
                    "Name": "AWSManagedRulesCommonRuleSet"
                }
            },
            "OverrideAction": {"Type": "NONE"},
            "VisibilityConfig": {
                "SampledRequestsEnabled": true,
                "CloudWatchMetricsEnabled": true,
                "MetricName": "CommonRulesMetric"
            }
        },
        {
            "Name": "AWSManagedRulesSQLiRuleSet",
            "Priority": 1,
            "Statement": {
                "ManagedRuleGroupStatement": {
                    "VendorName": "AWS",
                    "Name": "AWSManagedRulesSQLiRuleSet"
                }
            },
            "OverrideAction": {"Type": "NONE"},
            "VisibilityConfig": {
                "SampledRequestsEnabled": true,
                "CloudWatchMetricsEnabled": true,
                "MetricName": "SQLiRulesMetric"
            }
        },
        {
            "Name": "AWSManagedRulesLinuxRuleSet",
            "Priority": 2,
            "Statement": {
                "ManagedRuleGroupStatement": {
                    "VendorName": "AWS",
                    "Name": "AWSManagedRulesLinuxRuleSet"
                }
            },
            "OverrideAction": {"Type": "NONE"},
            "VisibilityConfig": {
                "SampledRequestsEnabled": true,
                "CloudWatchMetricsEnabled": true,
                "MetricName": "LinuxRulesMetric"
            }
        }
    ]' \
    --visibility-config '{
        "SampledRequestsEnabled": true,
        "CloudWatchMetricsEnabled": true,
        "MetricName": "HibacuWAFMetric"
    }'

echo "AWS WAF rules created successfully!"
echo ""
echo "Next steps:"
echo "1. Create a Web ACL in AWS WAF console"
echo "2. Associate it with your CloudFront distribution or Application Load Balancer"
echo "3. Configure rate-based rules for brute-force protection"
echo ""
echo "Recommended rate limit rules:"
echo "- /api/auth/login: 10 requests per minute per IP"
echo "- /api/auth/register: 5 requests per minute per IP"
echo "- General API: 100 requests per minute per IP"
