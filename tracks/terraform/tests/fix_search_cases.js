// Error text as people paste it into the Fix search, and the answer each one
// must get. tests/check_fix_search.js runs every case through site/fixsearch.js.
//
// onTopic: Terraform errors, with the CI prefixes, box drawing, timestamps and
//   names that real output has. `expect` is the entry that must open first.
// words: a few search words typed by hand. `expect` must be listed first; a
//   typed search never opens an answer on its own.
// offTopic: errors from other tools, many sharing words with entries
//   ("Access denied", "not found", "timeout", "locked"). None may open an
//   answer or be labelled a match.
"use strict";

const onTopic = [
  { expect: "inconsistent-lock", text: `2026-10-12T09:14:03.1234567Z ╷
2026-10-12T09:14:03.1235012Z │ Error: Inconsistent dependency lock file
2026-10-12T09:14:03.1235301Z │
2026-10-12T09:14:03.1235602Z │ The following dependency selections recorded in the lock file are
2026-10-12T09:14:03.1235899Z │ inconsistent with the current configuration:
2026-10-12T09:14:03.1236101Z │   - provider registry.terraform.io/hashicorp/random: required by this configuration but no version is selected
2026-10-12T09:14:03.1236400Z │
2026-10-12T09:14:03.1236702Z │ To make the initial dependency selections that will initialize the dependency lock file, run:
2026-10-12T09:14:03.1236999Z │   terraform init
2026-10-12T09:14:03.1237201Z ╵` },
  { expect: "plugins-not-installed", text: `$ terraform plan
╷
│ Error: Required plugins are not installed
│
│ The installed provider plugins are not consistent with the packages selected in the dependency lock file:
│   - registry.terraform.io/hashicorp/aws: there is no package for registry.terraform.io/hashicorp/aws 5.72.1 cached in .terraform/providers
│
│ Terraform uses external plugins to integrate with a variety of different infrastructure services. To download the plugins required for this configuration, run:
│   terraform init
╵` },
  { expect: "provider-query", text: `Initializing provider plugins...
- Finding hashicorp/aws versions matching "~> 4.0, >= 5.30.0"...
╷
│ Error: Failed to query available provider packages
│
│ Could not retrieve the list of available versions for provider hashicorp/aws: no available releases match the given constraints ~> 4.0, >= 5.30.0
╵` },
  { expect: "provider-query", text: `│ Error: Failed to query available provider packages
│
│ Could not retrieve the list of available versions for provider hashicorp/awss: provider registry registry.terraform.io does not have a provider named registry.terraform.io/hashicorp/awss` },
  { expect: "provider-checksum", text: `- Installing hashicorp/aws v5.72.1...
╷
│ Error: Failed to install provider
│
│ Error while installing hashicorp/aws v5.72.1: the current package for registry.terraform.io/hashicorp/aws 5.72.1 doesn't match any of the checksums previously recorded in the dependency lock file; for more information: https://developer.hashicorp.com/terraform/language/files/dependency-lock#checksum-verification
╵` },
  { expect: "core-version", text: `╷
│ Error: Unsupported Terraform Core version
│
│   on versions.tf line 2, in terraform:
│    2:   required_version = "~> 1.5.0"
│
│ This configuration does not support Terraform version 1.9.8. To proceed, either choose another supported Terraform version or update this version constraint.
╵` },
  { expect: "newer-state", text: `Error: Error loading state: state snapshot was created by Terraform v0.13.5, which is newer than current v0.12.31; upgrade to Terraform v0.13.5 or greater to work with this state` },
  { expect: "newer-state", text: `╷
│ Error: Resource instance managed by newer provider version
│
│ The current state of aws_s3_bucket.assets was created by a newer provider version than is currently selected. Upgrade the aws provider to work with this state.
╵` },
  { expect: "module-not-installed", text: `╷
│ Error: Module not installed
│
│   on main.tf line 14:
│   14: module "network" {
│
│ This module is not yet installed. Run "terraform init" to install all modules required by this configuration.
╵` },
  { expect: "module-version", text: `│ Error: Module version requirements have changed
│
│   on main.tf line 1, in module "vpc":
│    1:   source  = "terraform-aws-modules/vpc/aws"
│
│ The version requirements have changed since this module was installed and the installed version (5.1.2) is no longer acceptable. Run "terraform init" to install all modules required by this configuration.` },
  { expect: "credentials", text: `Planning failed. Terraform encountered an error while generating this plan.

╷
│ Error: No valid credential sources found
│
│   with provider["registry.terraform.io/hashicorp/aws"],
│   on providers.tf line 1, in provider "aws":
│    1: provider "aws" {
│
│ Please see https://registry.terraform.io/providers/hashicorp/aws
│ for more information about providing credentials.
│
│ Error: failed to refresh cached credentials, no EC2 IMDS role found, operation error ec2imds: GetMetadata, request canceled, context deadline exceeded
╵` },
  { expect: "credentials", text: `Error: error configuring S3 Backend: no valid credential sources for S3 Backend found.` },
  { expect: "unsupported-argument", text: `╷
│ Error: Unsupported argument
│
│   on ec2.tf line 7, in resource "aws_instance" "worker":
│    7:   instance_size = "t3.micro"
│
│ An argument named "instance_size" is not expected here.
╵` },
  { expect: "unsupported-block", text: `│ Error: Unsupported block type
│
│   on sg.tf line 12, in resource "aws_security_group" "api":
│   12:   egres {
│
│ Blocks of type "egres" are not expected here. Did you mean "egress"?` },
  { expect: "missing-argument", text: `╷
│ Error: Missing required argument
│
│   on modules.tf line 3, in module "db":
│    3: module "db" {
│
│ The argument "db_password" is required, but no definition was found.
╵` },
  { expect: "invalid-reference", text: `│ Error: Invalid reference
│
│   on outputs.tf line 2, in output "bucket":
│    2:   value = aws_s3_bucket
│
│ A reference to a resource type must be followed by at least one attribute access, specifying the resource name.` },
  { expect: "undeclared-resource", text: `╷
│ Error: Reference to undeclared resource
│
│   on lb.tf line 22, in resource "aws_lb" "public":
│   22:   subnets = aws_subnet.public[*].id
│
│ A managed resource "aws_subnet" "public" has not been declared in the root module.
╵` },
  { expect: "undeclared-variable", text: `Error: Reference to undeclared input variable

  on main.tf line 4, in provider "aws":
   4:   region = var.aws_region

An input variable with the name "aws_region" has not been declared. This variable can be declared with a variable "aws_region" {} block.` },
  { expect: "unsupported-attribute", text: `│ Error: Unsupported attribute
│
│   on main.tf line 31, in resource "aws_instance" "app":
│   31:   subnet_id = module.network.private_subnet
│     ├────────────────
│     │ module.network is a object
│
│ This object does not have an attribute named "private_subnet".` },
  { expect: "missing-instance-key", text: `│ Error: Missing resource instance key
│
│   on outputs.tf line 6, in output "worker_ip":
│    6:   value = aws_instance.worker.private_ip
│
│ Because aws_instance.worker has "count" set, its attributes must be accessed on specific instances.
│
│ For example, to correlate with indices of a referring resource, use:
│     aws_instance.worker[count.index]` },
  { expect: "cycle", text: `╷
│ Error: Cycle: aws_instance.api, aws_security_group_rule.api_to_db, aws_security_group.db
│
╵` },
  { expect: "invalid-for-each", text: `│ Error: Invalid for_each argument
│
│   on dns.tf line 8, in resource "aws_route53_record" "cert":
│    8:   for_each = toset(aws_acm_certificate.site.domain_validation_options[*].resource_record_name)
│
│ The "for_each" set includes values derived from resource attributes that cannot be determined until apply, and so Terraform cannot determine the full set of keys that will identify the instances of this resource.` },
  { expect: "invalid-count", text: `Error: Invalid count argument

  on alarms.tf line 3, in resource "aws_cloudwatch_metric_alarm" "cpu":
   3:   count = length(aws_instance.app.*.id)

The "count" value depends on resource attributes that cannot be determined until apply, so Terraform cannot predict how many instances will be created.` },
  { expect: "provider-not-present", text: `│ Error: Provider configuration not present
│
│ To work with aws_route53_record.validation its original provider configuration at provider["registry.terraform.io/hashicorp/aws"].dns is required, but it has been removed.` },
  { expect: "no-value-variable", text: `##[error]Terraform exited with code 1.
│ Error: No value for required variable
│
│   on variables.tf line 1:
│    1: variable "db_password" {
│
│ The root module input variable "db_password" is not set, and has no default value. Use a -var or -var-file command line argument to provide a value for this variable.` },
  { expect: "invalid-variable", text: `╷
│ Error: Invalid value for variable
│
│   on variables.tf line 4:
│    4: variable "instance_type" {
│     ├────────────────
│     │ var.instance_type is "m5.24xlarge"
│
│ Only t3 instance types are allowed in this account.
│
│ This was checked by the validation rule at variables.tf:8,3-13.
╵` },
  { expect: "sensitive-output", text: `│ Error: Output refers to sensitive values
│
│   on outputs.tf line 9:
│    9: output "db_connection" {
│
│ To reduce the risk of accidentally exporting sensitive data that was intended to be only internal, Terraform requires that any root module output containing sensitive data be explicitly marked as sensitive, to confirm your intent.` },
  { expect: "no-outputs", text: `$ terraform output
╷
│ Warning: No outputs found
│
│ The state file either has no outputs defined, or all the defined outputs are empty. Please define an output in your configuration with the \`output\` keyword and run \`terraform refresh\` for it to become available.
╵` },
  { expect: "fmt-check", text: `Run terraform fmt -check -recursive
modules/network/main.tf
variables.tf
Error: Terraform exited with code 3.
Error: Process completed with exit code 3.` },
  { expect: "state-lock", text: `2026-10-14T22:01:44.5520193Z Acquiring state lock. This may take a few moments...
2026-10-14T22:01:49.8120511Z ╷
2026-10-14T22:01:49.8121240Z │ Error: Error acquiring the state lock
2026-10-14T22:01:49.8121630Z │
2026-10-14T22:01:49.8122011Z │ Error message: operation error DynamoDB: PutItem, https response error StatusCode: 400, RequestID: Q8ABCDEFGHIJKLMNOPQRSTUVWXYZ, ConditionalCheckFailedException: The conditional request failed
2026-10-14T22:01:49.8122400Z │ Lock Info:
2026-10-14T22:01:49.8122800Z │   ID:        4f6c1e0a-9a3b-4d5e-8f21-6a7b8c9d0e1f
2026-10-14T22:01:49.8123100Z │   Path:      app-tf-state/prod/terraform.tfstate
2026-10-14T22:01:49.8123500Z │   Operation: OperationTypePlan
2026-10-14T22:01:49.8123900Z │   Who:       admin@build-07
2026-10-14T22:01:49.8124300Z │   Version:   1.9.8
2026-10-14T22:01:49.8124700Z │   Created:   2026-10-14 21:58:02.123456 +0000 UTC
2026-10-14T22:01:49.8125100Z ╵` },
  { expect: "backend-init", text: `╷
│ Error: Backend initialization required, please run "terraform init"
│
│ Reason: Unsetting the previously set backend "s3"
│
│ The "backend" is the interface that Terraform uses to store state,
│ perform operations, etc. If this message is showing up, it means that the
│ Terraform configuration you're using is using a custom configuration for
│ the Terraform backend.
╵` },
  { expect: "backend-changed", text: `Initializing the backend...
╷
│ Error: Backend configuration changed
│
│ A change in the backend configuration has been detected, which may require migrating existing state.
│
│ If you wish to attempt automatic migration of the state, use "terraform init -migrate-state".
│ If you wish to store the current configuration with no changes to the state, use "terraform init -reconfigure".
╵` },
  { expect: "backend-bucket", text: `Initializing the backend...
╷
│ Error: Failed to get existing workspaces: S3 bucket "app-terraform-state-111122223333" does not exist.
│
│ The referenced S3 bucket must have been previously created. If the S3 bucket
│ was created within the last minute, please wait for a minute or two and try
│ again.
│
│ Error: operation error S3: ListObjectsV2, https response error StatusCode: 404, RequestID: 0123456789ABCDEF, HostID: abc=, api error NoSuchBucket: The specified bucket does not exist
╵` },
  { expect: "stale-plan", text: `$ terraform apply tfplan
╷
│ Error: Saved plan is stale
│
│ The given plan file can no longer be applied because the state was changed by another operation after the plan was created.
╵` },
  { expect: "import-missing", text: `aws_iam_role.deploy: Importing from ID "deploy-role"...
╷
│ Error: Cannot import non-existent remote object
│
│ While attempting to import an existing object to "aws_iam_role.deploy", the provider detected that no object exists with the given id. Only pre-existing objects can be imported; check that the id is correct and that it is associated with the provider's configured region or endpoint, or use "terraform apply" to create a new remote object for this resource.
╵` },
  { expect: "already-managed", text: `│ Error: Resource already managed by Terraform
│
│ Terraform is already managing a remote object for aws_iam_role.deploy. To import to this address you must first remove the existing object from the state.` },
  { expect: "workspace-missing", text: `$ terraform workspace select prod-eu
Workspace "prod-eu" doesn't exist.

You can create this workspace with the "new" subcommand
or include the "-or-create" flag with the "select" subcommand.` },
  { expect: "forces-replacement", text: `  # aws_instance.api must be replaced
-/+ resource "aws_instance" "api" {
      ~ ami                          = "ami-0aaaaaaaaaaaaaaaa" -> "ami-0bbbbbbbbbbbbbbbb" # forces replacement
      ~ arn                          = "arn:aws:ec2:eu-west-1:111122223333:instance/i-0123456789abcdef0" -> (known after apply)

Plan: 1 to add, 0 to change, 1 to destroy.` },
  { expect: "prevent-destroy", text: `╷
│ Error: Instance cannot be destroyed
│
│   on rds.tf line 1:
│    1: resource "aws_db_instance" "billing" {
│
│ Resource aws_db_instance.billing has lifecycle.prevent_destroy set, but the plan calls for this resource to be destroyed. To avoid this error and continue with the plan, either disable lifecycle.prevent_destroy or reduce the scope of the plan using the -target option.
╵` },
  { expect: "drift", text: `Note: Objects have changed outside of Terraform

Terraform detected the following changes made outside of Terraform since the last "terraform apply" which may have affected this plan:

  # aws_security_group.web has changed
  ~ resource "aws_security_group" "web" {` },
  { expect: "count-shift", text: `  # aws_instance.node[1] will be updated in-place
  ~ resource "aws_instance" "node" {
      ~ tags = { "Name" = "node-b" -> "node-c" }
  # aws_instance.node[2] will be destroyed
  # (because index [2] is out of range for count)
  - resource "aws_instance" "node" {` },
  { expect: "renamed-resource", text: `  # aws_s3_bucket.logs will be destroyed
  # (because aws_s3_bucket.logs is not in configuration)
  - resource "aws_s3_bucket" "logs" {

  # aws_s3_bucket.access_logs will be created
  + resource "aws_s3_bucket" "access_logs" {` },
  { expect: "known-after-apply", text: `  # module.web.data.aws_iam_policy_document.assume will be read during apply
  # (depends on a resource or a module with changes pending)
 <= data "aws_iam_policy_document" "assume" {` },
  { expect: "targeting", text: `╷
│ Warning: Applied changes may be incomplete
│
│ The plan was created with the -target option in effect, so some changes requested in the configuration may have been ignored and the output values may not be fully updated. Run the following command to verify that no other changes are pending:
│     terraform plan
╵` },
  { expect: "targeting", text: `│ Warning: Resource targeting is in effect
│
│ You are creating a plan with the -target option, which means that the result of this plan may not represent all of the changes requested by the current configuration.` },
  { expect: "dependency-violation", text: `aws_security_group.app: Still destroying... [id=sg-0123456789abcdef0, 14m50s elapsed]
╷
│ Error: deleting Security Group (sg-0123456789abcdef0): operation error EC2: DeleteSecurityGroup, https response error StatusCode: 400, RequestID: 11111111-2222-3333-4444-555555555555, api error DependencyViolation: resource sg-0123456789abcdef0 has a dependent object
╵` },
  { expect: "duplicate-group", text: `│ Error: creating Security Group (app-sg): operation error EC2: CreateSecurityGroup, https response error StatusCode: 400, RequestID: abc, api error InvalidGroup.Duplicate: The security group 'app-sg' already exists for VPC 'vpc-0123456789abcdef0'
│
│   with aws_security_group.app,
│   on sg.tf line 1, in resource "aws_security_group" "app":` },
  { expect: "bucket-exists", text: `│ Error: creating S3 Bucket (assets): operation error S3: CreateBucket, https response error StatusCode: 409, RequestID: ABC, HostID: xyz=, BucketAlreadyExists:
│
│   with aws_s3_bucket.assets,
│   on s3.tf line 1, in resource "aws_s3_bucket" "assets":` },
  { expect: "bucket-not-empty", text: `aws_s3_bucket.reports: Destroying... [id=app-reports-2026]
╷
│ Error: deleting S3 Bucket (app-reports-2026): operation error S3: DeleteBucket, https response error StatusCode: 409, RequestID: ABC, HostID: xyz=, api error BucketNotEmpty: The bucket you tried to delete is not empty. You must delete all versions in the bucket.
╵` },
  { expect: "deletion-protection", text: `│ Error: deleting RDS DB Instance (app-db): operation error RDS: DeleteDBInstance, https response error StatusCode: 400, RequestID: abc, api error InvalidParameterCombination: Cannot delete protected DB Instance, please disable deletion protection and try again.` },
  { expect: "acl-not-supported", text: `│ Error: creating S3 Bucket (app-public) ACL: operation error S3: PutBucketAcl, https response error StatusCode: 400, RequestID: ABC, HostID: xyz=, api error AccessControlListNotSupported: The bucket does not allow ACLs` },
  { expect: "viewer-certificate", text: `│ Error: updating CloudFront Distribution (E1ABCDEFGHIJKL): operation error CloudFront: UpdateDistribution, https response error StatusCode: 400, RequestID: abc, InvalidViewerCertificate: The specified SSL certificate doesn't exist, isn't in us-east-1 region, isn't valid, or doesn't include a valid certificate chain.` },
  { expect: "data-not-found", text: `╷
│ Error: no matching EC2 Subnet found
│
│   with data.aws_subnet.private,
│   on data.tf line 5, in data "aws_subnet" "private":
│    5: data "aws_subnet" "private" {
│
╵` },
  { expect: "data-not-found", text: `│ Error: Your query returned no results. Please change your search criteria and try again.
│
│   with data.aws_ami.ubuntu,
│   on ami.tf line 1, in data "aws_ami" "ubuntu":` },
  { expect: "throttling", text: `│ Error: reading IAM Role (deploy): operation error IAM: GetRole, exceeded maximum number of attempts, 25, https response error StatusCode: 400, RequestID: abc, api error Throttling: Rate exceeded` },
  { expect: "create-timeout", text: `aws_eks_node_group.main: Still creating... [30m0s elapsed]
╷
│ Error: waiting for EKS Node Group (main:general) create: timeout while waiting for state to become 'ACTIVE' (last state: 'CREATING', timeout: 1h0m0s)
╵` },
  { expect: "tainted", text: `  # aws_instance.bastion is tainted, so must be replaced
-/+ resource "aws_instance" "bastion" {
      ~ id = "i-0123456789abcdef0" -> (known after apply)` },
  { expect: "state-push-serial", text: `$ terraform state push backup.tfstate
Failed to write state: cannot import state with serial 14 over newer state with serial 17` },
  { expect: "deprecated-argument", text: `╷
│ Warning: Argument is deprecated
│
│   with aws_s3_bucket.logs,
│   on s3.tf line 4, in resource "aws_s3_bucket" "logs":
│    4:   versioning {
│
│ Use the aws_s3_bucket_versioning resource instead
╵` },
  { expect: "test-assertion", text: `tests/tags.tftest.hcl... in progress
  run "has_owner_tag"... fail
╷
│ Error: Test assertion failed
│
│   on tests/tags.tftest.hcl line 6, in run "has_owner_tag":
│    6:     condition     = aws_instance.app.tags["Owner"] != ""
│
│ Every instance needs an Owner tag.
╵
tests/tags.tftest.hcl... tearing down
Failure! 0 passed, 1 failed.` },
  { expect: "duplicate-permission", text: `│ Error: authorizing Security Group (sg-0123456789abcdef0) Rule (ingress): operation error EC2: AuthorizeSecurityGroupIngress, https response error StatusCode: 400, RequestID: abc, api error InvalidPermission.Duplicate: the specified rule "peer: 0.0.0.0/0, TCP, from port: 443, to port: 443, ALLOW" already exists` },

  // Common errors the reference did not have before.
  { expect: "access-denied", text: `│ Error: creating EC2 Instance: operation error EC2: RunInstances, https response error StatusCode: 403, RequestID: 11111111-2222-3333-4444-555555555555, api error UnauthorizedOperation: You are not authorized to perform this operation. User: arn:aws:iam::111122223333:user/ci is not authorized to perform: ec2:RunInstances on resource: arn:aws:ec2:eu-west-1:111122223333:instance/* because no identity-based policy allows the ec2:RunInstances action. Encoded authorization failure message: abcdefgh
│
│   with aws_instance.app,
│   on main.tf line 1, in resource "aws_instance" "app":` },
  { expect: "access-denied", text: `│ Error: creating S3 Bucket (app-logs): operation error S3: CreateBucket, https response error StatusCode: 403, RequestID: ABC, HostID: xyz=, api error AccessDenied: Access Denied` },
  { expect: "expired-token", text: `│ Error: Retrieving AWS account details: validating provider credentials: retrieving caller identity from STS: operation error STS: GetCallerIdentity, https response error StatusCode: 403, RequestID: abc, api error ExpiredToken: The security token included in the request is expired` },
  { expect: "expired-token", text: `│ Error: validating provider credentials: retrieving caller identity from STS: operation error STS: GetCallerIdentity, https response error StatusCode: 403, RequestID: abc, api error InvalidClientTokenId: The security token included in the request is invalid.` },
  { expect: "expired-token", text: `│ Error: configuring Terraform AWS Provider: failed to get shared config profile, dev
│ Error when retrieving token from sso: Token has expired and refresh failed` },
  { expect: "duplicate-resource", text: `╷
│ Error: Duplicate resource "aws_s3_bucket" configuration
│
│   on storage.tf line 12:
│   12: resource "aws_s3_bucket" "logs" {
│
│ A aws_s3_bucket resource named "logs" was already declared at main.tf:30,1-34. Resource names must be unique per type in each module.
╵` },
  { expect: "unknown-function", text: `│ Error: Call to unknown function
│
│   on locals.tf line 3, in locals:
│    3:   count_az = lenght(var.azs)
│
│ There is no function named "lenght".` },
  { expect: "argument-required", text: `╷
│ Error: Argument or block definition required
│
│   on main.tf line 9, in resource "aws_instance" "app":
│    9:   "Name" = "web"
│
│ An argument or block definition is required here.
╵` },
  { expect: "unclosed-block", text: `│ Error: Unclosed configuration block
│
│   on network.tf line 20, in resource "aws_route_table" "private":
│   20: resource "aws_route_table" "private" {
│
│ There is no closing brace for this block before the end of the file. This may be caused by incorrect brace nesting elsewhere in this file.` },
  { expect: "invalid-expression", text: `│ Error: Invalid expression
│
│   on variables.tf line 3, in variable "region":
│    3:   default =
│
│ Expected the start of an expression, but found an invalid expression token.` },
  { expect: "incorrect-type", text: `│ Error: Incorrect attribute value type
│
│   on main.tf line 12, in resource "aws_instance" "app":
│   12:   vpc_security_group_ids = aws_security_group.app.id
│     ├────────────────
│     │ aws_security_group.app.id will be known only after apply
│
│ Inappropriate value for attribute "vpc_security_group_ids": set of string required.` },
  { expect: "invalid-index", text: `│ Error: Invalid index
│
│   on outputs.tf line 2, in output "third_subnet":
│    2:   value = aws_subnet.private[2].id
│     ├────────────────
│     │ aws_subnet.private is tuple with 2 elements
│
│ The given key does not identify an element in this collection value: the given index is greater than or equal to the length of the collection.` },
  { expect: "undeclared-var-value", text: `╷
│ Warning: Value for undeclared variable
│
│ The root module does not declare a variable named "regoin" but a value was found in file "terraform.tfvars". If you meant to use this value, add a "variable" block to the configuration.
╵` },
  { expect: "undeclared-var-value", text: `│ Error: Value for undeclared variable
│
│ A variable named "enviroment" was assigned on the command line, but the root module does not declare a variable of that name. To use this value, add a "variable" block to the configuration.` },
  { expect: "no-config", text: `$ terraform plan
╷
│ Error: No configuration files
│
│ Plan requires configuration to be present. Planning without a configuration would mark everything for destruction, which is normally not what is desired. If you would like to destroy everything, run plan with the -destroy option. Otherwise, create a Terraform configuration file (.tf file) and try again.
╵` },
  { expect: "state-digest", text: `│ Error: Error refreshing state: state data in S3 does not have the expected content.
│
│ This may be caused by unusually long delays in S3 processing a previous state
│ update. Please wait for a minute or two and try again. If this problem
│ persists, and neither S3 nor DynamoDB are experiencing an outage, you may need
│ to manually verify the remote state and update the Digest value stored in the
│ DynamoDB table to the following value: 0123456789abcdef0123456789abcdef` },
  { expect: "ami-not-found", text: `│ Error: creating EC2 Instance: operation error EC2: RunInstances, https response error StatusCode: 400, RequestID: abc, api error InvalidAMIID.NotFound: The image id '[ami-0123456789abcdef0]' does not exist` },
  { expect: "vcpu-limit", text: `│ Error: creating EC2 Instance: operation error EC2: RunInstances, https response error StatusCode: 400, RequestID: abc, api error VcpuLimitExceeded: You have requested more vCPU capacity than your current vCPU limit of 32 allows for the instance bucket that the specified instance type belongs to. Please visit http://aws.amazon.com/contact-us/ec2-request to request an adjustment to this limit.` },
  { expect: "inconsistent-result", text: `╷
│ Error: Provider produced inconsistent final plan
│
│ When expanding the plan for aws_lb_listener.https to include new values learned so far during apply, provider "registry.terraform.io/hashicorp/aws" produced an invalid new value for .certificate_arn: was cty.StringVal(""), but now cty.StringVal("arn:aws:acm:eu-west-1:111122223333:certificate/abc").
│
│ This is a bug in the provider, which should be reported in the provider's own issue tracker.
╵` },
  { expect: "inconsistent-result", text: `│ Error: Provider produced inconsistent result after apply
│
│ When applying changes to aws_iam_role_policy_attachment.ci, provider "provider[\\"registry.terraform.io/hashicorp/aws\\"]" produced an unexpected new value: Root resource was present, but now absent.
│
│ This is a bug in the provider, which should be reported in the provider's own issue tracker.` },
  { expect: "module-download", text: `Initializing modules...
Downloading git::https://github.com/example/terraform-aws-network.git?ref=v9.9.9 for network...
╷
│ Error: Failed to download module
│
│   on main.tf line 1:
│    1: module "network" {
│
│ Could not download module "network" (main.tf:1) source code from "git::https://github.com/example/terraform-aws-network.git?ref=v9.9.9": error downloading 'https://github.com/example/terraform-aws-network.git?ref=v9.9.9': /usr/bin/git exited with 1: error: pathspec 'v9.9.9' did not match any file(s) known to git
╵` },
  { expect: "cli-not-found", text: `admin@build-07:~/infra$ terraform init
bash: terraform: command not found` },
  { expect: "cli-not-found", text: `PS C:\\infra> terraform plan
terraform : The term 'terraform' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.` }
];

const words = [
  { expect: "state-lock", text: "state lock" },
  { expect: "perpetual-diff", text: "plan always shows the same change" },
  { expect: "empty-state", text: "plan wants to create everything" },
  { expect: "forces-replacement", text: "forces replacement" },
  { expect: "cycle", text: "cycle" },
  { expect: "credentials", text: "credentials" },
  { expect: "bucket-not-empty", text: "BucketNotEmpty" },
  { expect: "count-shift", text: "count destroys wrong instance" }
];

const offTopic = [
  { text: `INFO:__main__:Connecting to production database...
pymysql.err.OperationalError: (1045, "Access denied for user 'admin'@'localhost'")
ERROR:__main__:CRITICAL: Database operation failed` },
  { text: `ERROR 1049 (42000): Unknown database 'orders'` },
  { text: `psql: error: connection to server at "db.example.internal" (10.0.1.5), port 5432 failed: FATAL:  password authentication failed for user "app"` },
  { text: `Traceback (most recent call last):
  File "/app/worker.py", line 12, in <module>
    cur.execute("INSERT INTO jobs VALUES (?)", (job,))
sqlite3.OperationalError: database is locked` },
  { text: `$ sudo systemctl restart nginx
Failed to restart nginx.service: Access denied
See system logs and 'systemctl status nginx.service' for details.` },
  { text: `admin@db.example.internal: Permission denied (publickey).` },
  { text: `Unable to negotiate with 10.0.0.12 port 22: no matching host key type found. Their offer: ssh-rsa` },
  { text: `permission denied while trying to connect to the Docker daemon socket at unix:///var/run/docker.sock: Get "http://%2Fvar%2Frun%2Fdocker.sock/v1.45/containers/json": dial unix /var/run/docker.sock: connect: permission denied` },
  { text: `Error response from daemon: pull access denied for app-api, repository does not exist or may require 'docker login': denied: requested access to the resource is denied` },
  { text: `curl: (7) Failed to connect to localhost port 8080 after 0 ms: Connection refused` },
  { text: `The connection to the server localhost:8080 was refused - did you specify the right host or port?` },
  { text: `Error from server (NotFound): deployments.apps "web" not found` },
  { text: `  Warning  Failed     12s   kubelet  Failed to pull image "registry.example.internal/app:1.4": rpc error: code = NotFound desc = failed to pull and unpack image: not found
  Warning  Failed     12s   kubelet  Error: ErrImagePull
  Normal   BackOff    10s   kubelet  Back-off pulling image "registry.example.internal/app:1.4"
  Warning  Failed     10s   kubelet  Error: ImagePullBackOff` },
  { text: `Error: INSTALLATION FAILED: context deadline exceeded` },
  { text: `fatal: [web1]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: ssh: connect to host 10.0.0.5 port 22: Connection timed out", "unreachable": true}` },
  { text: `2026/10/14 22:01:49 [error] 1234#1234: *5678 upstream timed out (110: Connection timed out) while reading response header from upstream, client: 10.0.0.9, server: app.example.internal` },
  { text: `error: externally-managed-environment

× This environment is externally managed
╰─> To install Python packages system-wide, try apt install
    python3-xyz, where xyz is the package you are trying to
    install.` },
  { text: `Traceback (most recent call last):
  File "/app/main.py", line 1, in <module>
    import requests
ModuleNotFoundError: No module named 'requests'` },
  { text: `npm ERR! code ENOENT
npm ERR! syscall open
npm ERR! path /app/package.json
npm ERR! errno -2
npm ERR! enoent ENOENT: no such file or directory, open '/app/package.json'` },
  { text: `fatal: not a git repository (or any of the parent directories): .git` },
  { text: `fatal: invalid reference: feature/login` },
  { text: `remote: Permission to example/app.git denied to admin.
fatal: unable to access 'https://github.com/example/app.git/': The requested URL returned error: 403` },
  { text: `Error: Process completed with exit code 1.` },
  { text: `bash: kubectl: command not found` },
  { text: `Exception in thread "main" java.lang.NullPointerException
	at com.example.App.main(App.java:14)` },
  { text: `cp: cannot create regular file '/var/backups/db.sql': No space left on device` },
  { text: `fatal: [db1]: FAILED! => {"msg": "The conditional check 'result.rc == 0' failed. The error was: error while evaluating conditional (result.rc == 0): 'result' is undefined"}` }
];

module.exports = { onTopic, words, offTopic };
