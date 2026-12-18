// Real-world error text for the Troubleshoot search, pasted the way people paste it:
// with log prefixes, timestamps, run ids and lines before and after.
// onTopic: `expect` is the entry that must come first. offTopic: errors from other
// tools (and near-misses that share words with entries) that must not open an answer.
// Names, hosts and ids are placeholders.
"use strict";

const onTopic = [
  { expect: "missing-provenance", text: `Run gh attestation verify oci://registry.example.com/app@sha256:4f1c0de --owner example-org
Loaded digest sha256:4f1c0de for oci://registry.example.com/app
Error: none of the attestations matched the predicate type: https://slsa.dev/provenance/v1, found: https://cyclonedx.org/bom
Error: Process completed with exit code 1.` },
  { expect: "leaked-aws-key", text: `2026-10-30T09:14:02.118Z    ○
    │╲
    │ ○
    ○ ░
    ░    gitleaks

Finding:     aws_access_key_id = REDACTED
Secret:      REDACTED
RuleID:      aws-access-token
Entropy:     3.684184
File:        app/settings.py
Line:        14
Commit:      9b1c2d3
Author:      admin
Date:        2026-10-29T17:02:11Z
Fingerprint: 9b1c2d3:app/settings.py:aws-access-token:14

9:14AM INF 412 commits scanned.
9:14AM WRN leaks found: 1
Error: Process completed with exit code 1.` },
  { expect: "leaked-aws-key", text: "gitleaks found an AWS access key in our repo history, what do I do" },
  { expect: "env-committed", text: `$ git status
On branch feature/login
Changes to be committed:
  (use "git restore --staged <file>..." to unstage)
	new file:   .env
	modified:   app/main.py` },
  { expect: "env-committed", text: `[main 4e1f0a2] add config
 2 files changed, 9 insertions(+)
 create mode 100644 .env
 create mode 100644 app/config.py` },
  { expect: "gh013", text: `Enumerating objects: 7, done.
remote: error: GH013: Repository rule violations found for refs/heads/feature/billing.
remote:
remote: - GITHUB PUSH PROTECTION
remote:   —————————————————————————————————————————
remote:     Resolve the following violations before pushing again
remote:
remote:     - Push cannot contain secrets
To github.com:app/api.git
 ! [remote rejected] feature/billing -> feature/billing (push declined due to repository rule violations)
error: failed to push some refs to 'github.com:app/api.git'` },
  { expect: "gh013", text: "GH013" },
  { expect: "secret-in-layer", text: `2026-10-30T10:02:44Z	INFO	[secret] Secret scanning is enabled
ghcr.io/app/api:1.4.0 (debian 12.7)
/root/.netrc (secrets)
======================
Total: 1 (UNKNOWN: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 1)

CRITICAL: GitHub (github-pat)
════════════════════════════════════════
GitHub Personal Access Token
────────────────────────────────────────
 /root/.netrc:1 (added by 'COPY .netrc /root/.netrc')
────────────────────────────────────────` },
  { expect: "critical-cve-fix", text: `$ osv-scanner scan source -r .
Scanning dir .
Scanned /work/app/requirements.txt file and found 31 packages
╭─────────────────────────────────────┬──────┬───────────┬──────────┬─────────┬───────────────┬──────────────────╮
│ OSV URL                             │ CVSS │ ECOSYSTEM │ PACKAGE  │ VERSION │ FIXED VERSION │ SOURCE           │
├─────────────────────────────────────┼──────┼───────────┼──────────┼─────────┼───────────────┼──────────────────┤
│ https://osv.dev/PRACTICE-2026-0201  │ 9.1  │ PyPI      │ pillowx  │ 9.0.0   │ 9.0.3         │ requirements.txt │
╰─────────────────────────────────────┴──────┴───────────┴──────────┴─────────┴───────────────┴──────────────────╯` },
  { expect: "critical-cve-fix", text: `Found 2 known vulnerabilities in 1 package
Name     Version ID                 Fix Versions
-------- ------- ------------------ ------------
imgresize 2.1.0  PRACTICE-2026-0001 2.1.4` },
  { expect: "transitive", text: `$ pip-compile --upgrade-package xmlsafe requirements.in
Could not find a version that matches xmlsafe<0.9.3,==0.9.6 (from reportgen==1.8.2->-r requirements.in (line 4))
Tried: 0.9.0, 0.9.1, 0.9.2, 0.9.6` },
  { expect: "transitive", text: `ERROR: Cannot install -r requirements.txt (line 3) and xmlsafe==0.9.6 because these package versions have conflicting dependencies.

The conflict is caused by:
    The user requested xmlsafe==0.9.6
    reportgen 1.8.2 depends on xmlsafe<0.9.3

ERROR: ResolutionImpossible: for help visit https://pip.pypa.io/en/latest/topics/dependency-resolution/#dealing-with-dependency-conflicts` },
  { expect: "cve-no-fix", text: `│ OSV URL                             │ CVSS │ ECOSYSTEM │ PACKAGE  │ VERSION │ FIXED VERSION │ SOURCE           │
│ https://osv.dev/PRACTICE-2026-0077  │ 7.5  │ PyPI      │ pdfmerge │ 3.0.1   │ --            │ requirements.txt │` },
  { expect: "license", text: `2026-10-30T11:20:03Z	INFO	Number of language-specific files	num=1
requirements.txt (license)
==========================
Total: 1 (UNKNOWN: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 1)

┌───────────┬───────────────┬────────────────┬──────────┐
│  Package  │    License    │ Classification │ Severity │
├───────────┼───────────────┼────────────────┼──────────┤
│ reportpdf │ AGPL-3.0-only │ Forbidden      │ CRITICAL │
└───────────┴───────────────┴────────────────┴──────────┘` },
  { expect: "license", text: `Run actions/dependency-review-action@v4
Dependency review: comparing main...feature/charts
The following dependencies have incompatible licenses:
pip/chartforge@3.2.0 – License: AGPL-3.0-only
Error: Dependency review detected incompatible licenses.` },
  { expect: "malicious-package", text: `╭──────────────────────────────────┬──────┬───────────┬──────────┬─────────┬──────────────────╮
│ OSV URL                          │ CVSS │ ECOSYSTEM │ PACKAGE  │ VERSION │ SOURCE           │
│ https://osv.dev/MAL-2026-1234    │      │ PyPI      │ reqeusts │ 2.31.1  │ requirements.txt │
╰──────────────────────────────────┴──────┴───────────┴──────────┴─────────┴──────────────────╯
MAL-2026-1234: Malicious code in reqeusts (PyPI)` },
  { expect: "unpinned-dependency", text: `Collecting flask
ERROR: In --require-hashes mode, all requirements must have their versions pinned with ==. These do not:
    flask from https://files.pythonhosted.org/packages/flask-3.0.0-py3-none-any.whl` },
  { expect: "unpinned-dependency", text: `Warn: pipCommand not pinned by hash: Dockerfile:12
Warn: pipCommand not pinned by hash: .github/workflows/ci.yml:31` },
  { expect: "sast-sql", text: `┌──────────────────┐
│ 1 Code Finding   │
└──────────────────┘

    app/orders.py
   ❯❯❱ python.django.security.audit.formatted-sql-query.formatted-sql-query
          Detected possible formatted SQL query. Use parameterized queries instead.

           42┆ cursor.execute(f"SELECT * FROM orders WHERE id = {order_id}")` },
  { expect: "sast-sql", text: `>> Issue: [B608:hardcoded_sql_expressions] Possible SQL injection vector through string-based query construction.
   Severity: Medium   Confidence: Low
   CWE: CWE-89 (https://cwe.mitre.org/data/definitions/89.html)
   Location: ./app/db.py:27:15` },
  { expect: "sast-xss", text: `    app/views.py
   ❯❯❱ python.flask.security.audit.directly-returned-format-string.directly-returned-format-string
          Detected Flask route directly returning a formatted string. This is subject to cross-site scripting if user input can reach the string.` },
  { expect: "false-positive", text: "semgrep keeps flagging code that is not exploitable, how do I mark a false positive" },
  { expect: "run-as-root", text: `Events:
  Type     Reason     Age                From               Message
  ----     ------     ----               ----               -------
  Normal   Pulled     12s (x3 over 40s)  kubelet            Container image "ghcr.io/app/worker:2.0.1" already present on machine
  Warning  Failed     12s (x3 over 40s)  kubelet            Error: container has runAsNonRoot and image will run as root (pod: "worker-6d8f9c7b4-x2kqp_jobs(1a2b3c4d)", container: worker)` },
  { expect: "non-numeric-user", text: `  Warning  Failed  8s (x2 over 9s)  kubelet  Error: container has runAsNonRoot and image has non-numeric user (appuser), cannot verify user is non-root (pod: "web-5f4d-abcde_shop(9f8e)", container: web)` },
  { expect: "base-cves", text: `2026-10-30T08:01:12Z	INFO	Detected OS	family="debian" version="11.9"
ghcr.io/app/api:1.4.0 (debian 11.9)
===================================
Total: 187 (UNKNOWN: 0, LOW: 101, MEDIUM: 52, HIGH: 28, CRITICAL: 6)

┌──────────┬────────────────┬──────────┬──────────┬───────────────────┬───────────────┬──────────────┐
│ Library  │ Vulnerability  │ Severity │  Status  │ Installed Version │ Fixed Version │    Title     │
├──────────┼────────────────┼──────────┼──────────┼───────────────────┼───────────────┼──────────────┤` },
  { expect: "wheel-build", text: `#12 41.3   error: command 'gcc' failed: No such file or directory
#12 41.3   ERROR: Failed building wheel for imgresize
#12 41.4 ERROR: Failed to build installable wheels for some pyproject.toml based projects (imgresize)
#12 ERROR: process "/bin/sh -c pip install -r requirements.txt" did not complete successfully: exit code: 1` },
  { expect: "public-bucket", text: `terraform scan results:

Passed checks: 14, Failed checks: 1, Skipped checks: 0

Check: CKV_AWS_20: "S3 Bucket has an ACL defined which allows public READ access."
	FAILED for resource: aws_s3_bucket_acl.reports
	File: /s3.tf:21-25
	Guide: https://docs.prismacloud.io/en/enterprise-edition/policy-reference/aws-policies/s3-policies/s3-1-acl-read-permissions-everyone` },
  { expect: "open-ssh", text: `Check: CKV_AWS_24: "Ensure no security groups allow ingress from 0.0.0.0:0 to port 22"
	FAILED for resource: aws_security_group.bastion
	File: /network.tf:3-20` },
  { expect: "open-ssh", text: "CKV_AWS_24" },
  { expect: "unencrypted-storage", text: `Check: CKV_AWS_16: "Ensure all data stored in RDS is securely encrypted at rest"
	FAILED for resource: aws_db_instance.orders
	File: /rds.tf:1-18` },
  { expect: "iam-wildcard", text: `Check: CKV_AWS_62: "Ensure IAM policies that allow full "*-*" administrative privileges are not created"
	FAILED for resource: aws_iam_policy.deployer
	File: /iam.tf:10-24` },
  { expect: "privileged-pod", text: `$ kube-linter lint k8s/
KubeLinter 0.7.1

k8s/debug.yaml: (object: shop/debug apps/v1, Kind=Deployment) container "toolbox" is privileged (check: privileged-container, remediation: Do not run your container as privileged unless it is required.)

Error: found 1 lint errors` },
  { expect: "no-netpol", text: `FAIL - k8s/api.yaml - main - namespace "payments" has no default-deny NetworkPolicy

2 tests, 1 passed, 0 warnings, 1 failure, 0 exceptions` },
  { expect: "cluster-admin", text: `k8s/rbac.yaml: (object: <no namespace>/worker-admin rbac.authorization.k8s.io/v1, Kind=ClusterRoleBinding) cluster-admin role is bound to the service account worker (check: cluster-admin-role-binding, remediation: Create and assign a separate role that has access to specific resources/actions needed for the service account.)` },
  { expect: "secret-in-git-k8s", text: `FAIL - k8s/db-secret.yaml - main - Secret "payments-db" is committed to git; create it from the secret store` },
  { expect: "unpinned-action", text: `error[unpinned-uses]: unpinned action reference
  --> .github/workflows/release.yml:24:9
   |
24 |       - uses: docker/build-push-action@v6
   |         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ action is not pinned to a hash (required by blanket policy)
   |
   = note: audit confidence → High` },
  { expect: "unpinned-action", text: `Warn: third-party GitHubAction not pinned by hash: .github/workflows/ci.yml:18
Warn: GitHub-owned GitHubAction not pinned by hash: .github/workflows/ci.yml:12` },
  { expect: "unresolvable-sha", text: `Current runner version: '2.329.0'
Prepare workflow directory
Prepare all required actions
Getting action download info
Error: Unable to resolve action \`actions/checkout@v9\`, unable to find version \`v9\`` },
  { expect: "template-injection", text: `error[template-injection]: code injection via template expansion
  --> .github/workflows/greet.yml:15:9
   |
15 |         run: echo "Thanks \${{ github.event.issue.title }}"
   |                           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ may expand into attacker-controllable code` },
  { expect: "excessive-permissions", text: `warning[excessive-permissions]: overly broad permissions
  --> .github/workflows/lint.yml:1:1
   |
 1 | / name: lint
   = note: audit confidence → Medium` },
  { expect: "ghcr-denied", text: `#14 pushing layers 0.8s done
#14 ERROR: failed to push ghcr.io/app/api:1.4.0: denied: installation not allowed to Write organization package
ERROR: failed to solve: failed to push ghcr.io/app/api:1.4.0` },
  { expect: "ghcr-denied", text: `The push refers to repository [ghcr.io/app/api]
5f70bf18a086: Preparing
denied: permission_denied: write_package` },
  { expect: "oidc-id-token", text: `Run aws-actions/configure-aws-credentials@v4
It looks like you might be trying to authenticate with OIDC. Did you mean to set the \`id-token\` permission? If you are not trying to authenticate with OIDC and the action is working successfully, you can ignore this message.
Error: Credentials could not be loaded, please check your action inputs: Could not load credentials from any providers` },
  { expect: "secret-in-logs", text: `Run echo "$DEPLOY_TOKEN" | base64
UFJBQ1RJQ0UtZGVwbG95LXRva2Vu` },
  { expect: "pr-target", text: `|---------|------------------------|--------------------------------|
|  0 / 10 | Dangerous-Workflow     | dangerous workflow patterns    |
|         |                        | detected                       |` },
  { expect: "pr-target", text: `error[dangerous-triggers]: use of fundamentally insecure workflow trigger
 --> .github/workflows/label.yml:3:1
  |
3 | / on:
4 | |   pull_request_target:` },
  { expect: "trivy-ratelimit", text: `2026-10-30T07:45:10Z	INFO	Downloading vulnerability DB...
2026-10-30T07:45:11Z	FATAL	Fatal error	run error: init error: DB error: failed to download vulnerability DB: OCI repository error: 1 error occurred:
	* GET https://ghcr.io/v2/aquasecurity/trivy-db/manifests/2: TOOMANYREQUESTS: retry-after: 412.6µs, allowed: 44000/minute` },
  { expect: "skip-db-update", text: `2026-10-30T07:50:02Z	FATAL	Fatal error	flag error: --skip-db-update cannot be specified on the first run` },
  { expect: "pip-401", text: `Looking in indexes: https://pypi.example.internal/simple/
ERROR: 401 Client Error: Unauthorized for url: https://pypi.example.internal/simple/app-billing/
Error: Process completed with exit code 1.` },
  { expect: "pip-401", text: `Looking in indexes: https://pypi.example.internal/simple/
ERROR: HTTP error 401 while getting https://pypi.example.internal/packages/app_billing-2.0.0.tar.gz` },
  { expect: "no-signatures", text: `$ cosign verify --certificate-identity-regexp '^https://github.com/app/' --certificate-oidc-issuer https://token.actions.githubusercontent.com ghcr.io/app/api:1.4.0
Error: no signatures found
main.go:69: error during command execution: no signatures found` },
  { expect: "kyverno-denied", text: `Error from server: error when creating "k8s/api.yaml": admission webhook "mutate.kyverno.svc-fail" denied the request:

resource Deployment/shop/api was blocked due to the following policies

verify-image-signature:
  verify-signature: 'failed to verify image ghcr.io/app/api:1.4.0: .attestors[0].entries[0].keyless: no matching signatures'` },
  { expect: "missing-sbom", text: `$ cosign verify-attestation --type cyclonedx --certificate-identity-regexp '^https://github.com/app/' --certificate-oidc-issuer https://token.actions.githubusercontent.com ghcr.io/app/api:1.4.0
Error: no matching attestations: none of the attestations matched the predicate type: cyclonedx, found: https://slsa.dev/provenance/v1` },
  { expect: "tfstate-secrets", text: `Finding:     "password": "REDACTED",
Secret:      REDACTED
RuleID:      generic-api-key
Entropy:     4.12
File:        infra/terraform.tfstate
Line:        88
9:31AM WRN leaks found: 3` },
  { expect: "imdsv1", text: `Check: CKV_AWS_79: "Ensure Instance Metadata Service Version 1 is not enabled"
	FAILED for resource: aws_instance.web
	File: /ec2.tf:1-22` },
  { expect: "branch-protection-off", text: `|  0 / 10 | Branch-Protection      | branch protection not enabled  |
|         |                        | on development/release         |
|         |                        | branches                       |` },
  { expect: "dependabot-backlog", text: `$ gh pr list --author app/dependabot
#212  Bump requests from 2.31.0 to 2.32.3            dependabot/pip/requests-2.32.3
#215  Bump actions/setup-python from 5.1.0 to 6.0.0   dependabot/github_actions/actions/setup-python-6.0.0
#219  Bump pillow from 10.3.0 to 11.0.0              dependabot/pip/pillow-11.0.0` },
  { expect: "vex-not-affected", text: "trivy blocks the release on a CVE in code we never call, can I mark it not_affected with vex" },
  { expect: "tag-moved", text: `    verifyImages:
    - imageReferences:
      - "ghcr.io/app/*"
      mutateDigest: false
      verifyDigest: false
      required: true` },
  { expect: "filter-repo-fresh", text: `$ git filter-repo --path .env --invert-paths
Aborting: Refusing to destructively overwrite repo history since
this does not look like a fresh clone.
  (expected freshly packed repo)
Please operate on a fresh clone instead.  If you want to proceed
anyway, use --force.` },
  { expect: "origin-removed", text: `$ git push --force origin main
fatal: 'origin' does not appear to be a git repository
fatal: Could not read from remote repository.

Please make sure you have the correct access rights
and the repository exists.` },
  { expect: "zap-headers", text: `Total of 18 URLs
PASS: Vulnerable JS Library (Powered by Retire.js) [10003]
WARN-NEW: Strict-Transport-Security Header Not Set [10035] x 6
FAIL-NEW: Content Security Policy (CSP) Header Not Set [10038] x 4
FAIL-NEW: 1	FAIL-INPROG: 0	WARN-NEW: 1	WARN-INPROG: 0	INFO: 0	IGNORE: 0	PASS: 52` },
  { expect: "zap-headers", text: "WARN-NEW: X-Content-Type-Options Header Missing [10021] x 12" },
  { expect: "new-advisory", text: `$ grype sbom:./sbom.cdx.json
 ✔ Scanned for vulnerabilities     [3 vulnerability matches]
NAME        INSTALLED  FIXED-IN  TYPE    VULNERABILITY       SEVERITY
quickcache  3.4.0      3.4.1     python  PRACTICE-2026-0058  Critical` },
  { expect: "key-used", text: `{
    "EventName": "CreateAccessKey",
    "EventSource": "iam.amazonaws.com",
    "Username": "ci-deployer",
    "CloudTrailEvent": "{\\"eventVersion\\":\\"1.09\\",\\"sourceIPAddress\\":\\"198.51.100.24\\",\\"userAgent\\":\\"aws-cli/2.17.0\\"}"
}` },
  { expect: "delete-conflict", text: `$ aws iam delete-user --user-name ci-backdoor

An error occurred (DeleteConflict) when calling the DeleteUser operation: Cannot delete entity, must detach all policies first.` },

  // Common errors that had no entry before.
  { expect: "resource-not-accessible", text: `Run actions/github-script@v7
RequestError [HttpError]: Resource not accessible by integration
    at /home/runner/work/_actions/actions/github-script/v7/dist/index.js:9537:21
Error: Unhandled error: HttpError: Resource not accessible by integration` },
  { expect: "resource-not-accessible", text: `Run github/codeql-action/upload-sarif@v3
Uploading results
Error: Resource not accessible by integration - https://docs.github.com/rest/code-scanning/code-scanning#upload-an-analysis-as-sarif-data` },
  { expect: "oidc-assume-role", text: `Run aws-actions/configure-aws-credentials@v4
  with:
    role-to-assume: arn:aws:iam::111122223333:role/github-deploy
    aws-region: eu-west-1
Error: Could not assume role with OIDC: Not authorized to perform sts:AssumeRoleWithWebIdentity` },
  { expect: "oidc-assume-role", text: "Error: Could not assume role with OIDC: No OpenIDConnect provider found in your account for https://token.actions.githubusercontent.com" },
  { expect: "pod-security", text: `$ kubectl apply -f k8s/worker.yaml
Error from server (Forbidden): error when creating "k8s/worker.yaml": pods "worker" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "worker" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "worker" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "worker" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "worker" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")` },
  { expect: "pod-security", text: `Warning: would violate PodSecurity "restricted:latest": privileged (container "debug" must not set securityContext.privileged=true)
deployment.apps/debug created
$ kubectl get events -n tools
LAST SEEN   TYPE      REASON         OBJECT                        MESSAGE
4s          Warning   FailedCreate   replicaset/debug-6c9f7d8b5    Error creating: pods "debug-6c9f7d8b5-7xk2q" is forbidden: violates PodSecurity "restricted:latest": privileged` },
  { expect: "dockerhub-ratelimit", text: `#3 [internal] load metadata for docker.io/library/python:3.12-slim
#3 ERROR: failed to do request: toomanyrequests: You have reached your pull rate limit. You may increase the limit by authenticating and upgrading: https://www.docker.com/increase-rate-limit` },
  { expect: "dockerhub-ratelimit", text: `Error response from daemon: toomanyrequests: You have reached your pull rate limit. You may increase the limit by authenticating and upgrading: https://www.docker.com/increase-rate-limit
Error: Process completed with exit code 1.` },
  { expect: "dependency-review-unsupported", text: `Run actions/dependency-review-action@v4
Error: Dependency review is not supported on this repository. Please ensure that Dependency graph is enabled along with GitHub Advanced Security on private repositories, see https://github.com/app/api/settings/security_analysis` },
  { expect: "code-scanning-disabled", text: `Run github/codeql-action/analyze@v3
Uploading results
Error: Advanced Security must be enabled for this repository to use code scanning.` },
  { expect: "code-scanning-disabled", text: "Warning: Code scanning is not enabled for this repository. Please enable code scanning in the repository settings." },
  { expect: "cosign-identity", text: `$ cosign verify --certificate-identity https://github.com/app/api/.github/workflows/release.yml@refs/heads/main --certificate-oidc-issuer https://token.actions.githubusercontent.com ghcr.io/app/api:1.4.0
Error: no matching signatures: none of the expected identities matched what was in the certificate, got subjects [https://github.com/app/api/.github/workflows/release.yml@refs/tags/v1.4.0] with issuer https://token.actions.githubusercontent.com
main.go:74: error during command execution: no matching signatures: none of the expected identities matched what was in the certificate` },
];

const offTopic = [
  // The owner's example.
  { text: `INFO:__main__:Connecting to production database...
pymysql.err.OperationalError: (1045, "Access denied for user 'admin'@'localhost'")
ERROR:__main__:CRITICAL: Database operation failed` },
  { text: `psycopg2.OperationalError: connection to server at "db.example.internal" (10.0.4.12), port 5432 failed: FATAL:  password authentication failed for user "app"` },
  { text: `Traceback (most recent call last):
  File "/app/main.py", line 3, in <module>
    import requests
ModuleNotFoundError: No module named 'requests'` },
  { text: "admin@db.example.internal: Permission denied (publickey)." },
  { text: "bash: ./deploy.sh: Permission denied" },
  { text: "Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?" },
  { text: "Error response from daemon: pull access denied for app/worker, repository does not exist or may require 'docker login': denied: requested access to the resource is denied" },
  { text: `An error occurred (AccessDenied) when calling the GetObject operation: User: arn:aws:iam::111122223333:user/admin is not authorized to perform: s3:GetObject on resource: "arn:aws:s3:::app-reports/2026/q3.csv" because no identity-based policy allows the s3:GetObject action` },
  { text: `NAME                     READY   STATUS             RESTARTS   AGE
api-7c9d8f6b5-2xkqp      0/1     ImagePullBackOff   0          3m` },
  { text: `Error from server (NotFound): pods "api-7c9d8f6b5-2xkqp" not found` },
  { text: "curl: (7) Failed to connect to db.example.internal port 8080 after 2 ms: Connection refused" },
  { text: `Get "https://api.example.internal/health": context deadline exceeded (Client.Timeout exceeded while awaiting headers)` },
  { text: `│ Error: Error acquiring the state lock
│
│ Error message: ConditionalCheckFailedException: The conditional request failed
│ Lock Info:
│   ID:        8f0c2b6e-1d4a-4c3e-9b7a-2f1e0d9c8b7a
│   Path:      app-tfstate/prod/terraform.tfstate
│   Operation: OperationTypeApply` },
  { text: "fatal: not a git repository (or any of the parent directories): .git" },
  { text: `remote: Permission to app/api.git denied to admin.
fatal: unable to access 'https://github.com/app/api.git/': The requested URL returned error: 403` },
  { text: "fatal: Authentication failed for 'https://github.com/app/api.git/'" },
  { text: `    State:          Terminated
      Reason:       OOMKilled
      Exit Code:    137` },
  { text: `Error from server (Forbidden): error when creating "k8s/api.yaml": admission webhook "validation.gatekeeper.sh" denied the request: [require-owner-label] you must provide labels: {"owner"}` },
  { text: "ERROR: Could not find a version that satisfies the requirement flask==9.9.9 (from versions: 2.3.3, 3.0.0, 3.0.3)" },
  { text: "x509: certificate signed by unknown authority" },
  { text: `Exception in thread "main" java.lang.NullPointerException
	at com.example.App.main(App.java:14)` },
  { text: "npm ERR! code ENOENT\nnpm ERR! syscall open\nnpm ERR! path /app/package.json" },
  { text: "Error: ENOENT: no such file or directory, open '/app/.env'" },
  { text: "Access denied" },
  { text: "permission denied" },
  { text: "connection refused" },
  { text: "timeout" },
  { text: "not found" },
  { text: "Error: Process completed with exit code 1." },
  { text: "nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)" },
  { text: "sqlite3.OperationalError: database is locked" },
];

module.exports = { onTopic, offTopic };
