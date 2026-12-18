// Content for the DevOps Nimbus DevSecOps site. Plain data, no logic.
"use strict";

window.TRACK = {
  // What each stage teaches, shown beside its heading on the Path.
  stageNotes: { "Foundations": "Threats and secrets first.", "Code and dependencies": "Scan what you write and what you import.", "Build and package": "Images, infrastructure and clusters.", "Pipeline and release": "Sign it, gate it, ship it.", "Runtime and response": "Watch production and respond." },
  repo: "https://github.com/SandeepKomal/devops-nimbus/tree/main/tracks/devsecops",
  site: "https://sandeepkomal.github.io/devops-nimbus/devsecops/",

  // Standards the site refers to, with their official pages.
  standards: [
    ["OWASP Top 10", "https://owasp.org/www-project-top-ten/", "The ten most critical web application security risks. The current edition is 2025; the site cites it by category (A03 Software Supply Chain Failures, A05 Injection, A08 Software or Data Integrity Failures). The 2021 edition was the previous one."],
    ["OWASP ASVS", "https://owasp.org/www-project-application-security-verification-standard/", "Application Security Verification Standard: testable requirements in three levels, from basic to high assurance."],
    ["OWASP SAMM", "https://owaspsamm.org/", "Software Assurance Maturity Model: measure and improve a security programme across Governance, Design, Implementation, Verification and Operations."],
    ["OWASP Top 10 CI/CD Security Risks", "https://owasp.org/www-project-top-10-ci-cd-security-risks/", "Risks specific to pipelines, such as poisoned pipeline execution and insufficient credential hygiene."],
    ["SLSA", "https://slsa.dev/", "Supply-chain Levels for Software Artifacts: build provenance and a hardened build platform, in levels."],
    ["NIST SSDF (SP 800-218)", "https://csrc.nist.gov/projects/ssdf", "Secure Software Development Framework: practices grouped as Prepare the Organization (PO), Protect the Software (PS), Produce Well-Secured Software (PW) and Respond to Vulnerabilities (RV)."],
    ["CIS Benchmarks", "https://www.cisecurity.org/cis-benchmarks", "Consensus hardening guides for Kubernetes, Docker, AWS and more; kube-bench and Prowler check against them."],
    ["OpenSSF Scorecard", "https://scorecard.dev/", "Automated checks of a repository's supply-chain practices, scored 0 to 10."]
  ],

  levels: [
    { id: "00", title: "What DevSecOps changes", topic: "Shift left, shared ownership", stage: "Foundations",
      learn: ["Why a finding costs less the earlier it is found", "Who owns security in a pipeline: everyone, with the security team setting the gates", "How this repository's workflows map to the stages of delivery"],
      lab: "Read the pipeline map in the README, then open each workflow under .github/workflows and name the stage it guards.", cmds: ["git clone https://github.com/SandeepKomal/devops-nimbus.git", "ls .github/workflows"], workflows: [], scenarios: ["silent-gate"] },
    { id: "01", title: "Threat modelling", topic: "STRIDE, data flows, abuse cases", stage: "Foundations",
      learn: ["Draw a data-flow diagram and mark trust boundaries", "Walk it with STRIDE: spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege", "Turn threats into tests and pipeline checks"],
      lab: "Model the practice orders API: browser, API, database, S3 bucket, CI. List one threat per STRIDE letter and the control that answers it.", cmds: [], workflows: [], scenarios: ["cmd-injection"] },
    { id: "02", title: "Secrets", topic: "Detection, rotation, history rewrite", stage: "Foundations",
      learn: ["Detect secrets before commit (pre-commit) and in history (CI)", "Rotate first, then purge history with git filter-repo", "Push protection, and why it is not enough alone"],
      lab: "Run gitleaks over this repository's whole history, locally and as the existing workflow does.", cmds: ["gitleaks git -v .", "gitleaks dir ."], workflows: ["gitleaks.yml", "ghas.yml"], scenarios: ["aws-key", "dotenv", "push-protection", "hardcoded"] },
    { id: "03", title: "Static analysis (SAST)", topic: "CodeQL, Semgrep, triage", stage: "Code and dependencies",
      learn: ["What SAST finds well (injection, unsafe APIs) and what it cannot", "Reading a finding: source, sink, rule ID", "Suppressing a false positive narrowly, with a reason"],
      lab: "Run Semgrep's Python and security rules over a project of yours and triage each finding as fix, false positive or accepted.", cmds: ["semgrep scan --config p/python --config p/security-audit ."], workflows: ["codeql.yml", "semgrep.yml"], scenarios: ["sqli", "xss", "yaml-load", "cmd-injection", "false-positive"] },
    { id: "04", title: "Dependencies (SCA)", topic: "Lock files, advisories, licences", stage: "Code and dependencies",
      learn: ["Direct versus transitive dependencies", "Lock files with hashes", "Licence policy as part of the gate"],
      lab: "Scan a project's lock file with OSV-Scanner and Trivy and compare the results.", cmds: ["osv-scanner scan source -r .", "trivy fs --scanners vuln,license ."], workflows: ["dependency-review.yml", "trivy.yml"], scenarios: ["vuln-dep", "transitive", "license", "unpinned-deps", "dependabot"] },
    { id: "05", title: "Supply chain and SBOM", topic: "SBOMs, typosquats, dependency confusion", stage: "Code and dependencies",
      learn: ["Generate a CycloneDX or SPDX SBOM per image", "Typosquatting and dependency confusion, and the resolver settings that stop them", "Answering \"are we affected?\" from SBOMs"],
      lab: "Generate an SBOM for an image, then scan the SBOM instead of the image.", cmds: ["syft alpine:3.20 -o cyclonedx-json=sbom.cdx.json", "grype sbom:./sbom.cdx.json"], workflows: ["sbom.yml"], scenarios: ["missing-sbom", "typosquat", "dep-confusion"] },
    { id: "06", title: "Container images", topic: "Base images, users, layers", stage: "Build and package",
      learn: ["Choose slim, alpine or distroless bases", "Run as a numeric non-root user", "Keep secrets out of layers with BuildKit secret mounts"],
      lab: "Build an image, scan it, then shrink it and scan again.", cmds: ["docker build -t app:dev .", "trivy image app:dev", "docker history --no-trunc app:dev"], workflows: ["container-security.yml", "docker-security.yml"], scenarios: ["root", "base-image", "latest-tag", "docker-layer", "build-args", "vex"] },
    { id: "07", title: "Infrastructure as code", topic: "Checkov, Trivy config, least privilege", stage: "Build and package",
      learn: ["Scan Terraform before plan", "The usual cloud mistakes: public storage, open ports, no encryption, wildcard IAM", "Why skipping a check is a decision, not a fix"],
      lab: "Scan a Terraform folder with Checkov and Trivy and fix the top findings.", cmds: ["checkov -d terraform", "trivy config terraform"], workflows: ["iac-security.yml", "terraform-security.yml"], scenarios: ["public-bucket", "ssh-open", "unencrypted", "iam-wildcard", "imdsv1", "tf-state"] },
    { id: "08", title: "Kubernetes security", topic: "Pod security, RBAC, NetworkPolicy", stage: "Build and package",
      learn: ["Pod Security Standards (restricted) and securityContext", "Least-privilege RBAC", "Default-deny NetworkPolicies", "Secrets that are not in git"],
      lab: "Lint manifests, then check a real cluster's nodes against the CIS Kubernetes Benchmark.", cmds: ["kube-linter lint k8s/", "kubectl apply -f https://raw.githubusercontent.com/aquasecurity/kube-bench/main/job.yaml"], workflows: ["kubernetes-security.yml", "kubernetes-iac-security.yml"], scenarios: ["privileged", "netpol", "rbac", "k8s-secret"] },
    { id: "09", title: "Securing the pipeline", topic: "Pinning, permissions, injection, OIDC", stage: "Pipeline and release",
      learn: ["Pin actions by SHA", "Least-privilege GITHUB_TOKEN per job", "Script injection and pull_request_target", "OIDC instead of stored cloud keys"],
      lab: "Audit this repository's workflows with zizmor, the same tool its action-security workflow runs.", cmds: ["zizmor .github/workflows/"], workflows: ["action-security.yml", "ci.yml", "cloud-security.yml"], scenarios: ["unpinned-action", "script-injection", "token-perms", "oidc", "log-leak", "branch-protection"] },
    { id: "10", title: "Signing and provenance", topic: "Sigstore, SLSA, admission", stage: "Pipeline and release",
      learn: ["Keyless signing with cosign in CI", "Attestations: SBOM and provenance", "Admission policies that only run verified images"],
      lab: "Sign and verify an image with a local key pair.", cmds: ["cosign generate-key-pair", "cosign sign --key cosign.key <image>", "cosign verify --key cosign.pub <image>"], workflows: ["security-scorecard.yml"], scenarios: ["unsigned-image", "scorecard", "tag-mutability"] },
    { id: "11", title: "Release gates and exceptions", topic: "Policy as code, risk acceptance", stage: "Pipeline and release",
      learn: ["Write the gate down (thresholds, required checks)", "Exceptions with an owner, a reason and an expiry", "Keep scanners healthy: mirrors, caches, timeouts"],
      lab: "Compare this repository's ci.yml gates with the Jenkins pipeline in the DevSecOps file: the same stages, two CI systems.", cmds: ["cat DevSecOps", "cat .github/workflows/ci.yml"], workflows: ["ci.yml", "cd.yml"], scenarios: ["no-fix", "false-positive", "trivy-ratelimit", "silent-gate", "vex"] },
    { id: "12", title: "DAST and runtime", topic: "ZAP baseline, headers, new advisories", stage: "Runtime and response",
      learn: ["Passive baseline scans versus active scans, and where each is allowed", "Security headers", "Shift right: continuous scanning of what already runs"],
      lab: "Run a ZAP baseline scan against a site you own (only targets you are authorised to test).", cmds: ["docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://staging.example.com"], workflows: ["dast.yml", "zap_dast.yml", "dast-nikto.yml"], scenarios: ["dast-headers", "cve-in-prod"] },
    { id: "13", title: "Cloud posture and incident response", topic: "CIS AWS, CloudTrail, containment", stage: "Runtime and response",
      learn: ["Posture checks against the CIS AWS Foundations Benchmark with Prowler", "Contain, scope, eradicate, recover", "What CloudTrail tells you, and what it does not"],
      lab: "Run the repository's Prowler workflow against an account you own, with an OIDC role.", cmds: ["prowler aws --compliance cis_5.0_aws"], workflows: ["cloud-security.yml"], scenarios: ["leaked-token", "cloudtrail"] }
  ],

  // What each of the repository's workflows does, for the Path page.
  workflows: {
    "gitleaks.yml": "gitleaks over the full history (fetch-depth: 0) on every push and pull request, and weekly.",
    "ghas.yml": "CodeQL code scanning, dependency review on pull requests, and a checklist of repository security settings.",
    "codeql.yml": "CodeQL with the security-extended queries; here on the workflows themselves (the actions language).",
    "semgrep.yml": "Semgrep with the Python, security-audit and secrets rulesets; results go to code scanning as SARIF.",
    "dependency-review.yml": "Blocks pull requests that add dependencies with high or critical advisories.",
    "trivy.yml": "Trivy filesystem scan for vulnerabilities, misconfigurations and secrets; fails on HIGH and CRITICAL.",
    "sbom.yml": "Generates a CycloneDX SBOM of the repository and keeps it as a workflow artifact.",
    "container-security.yml": "Builds any Dockerfile and scans the image with Trivy.",
    "docker-security.yml": "Hadolint on the Dockerfile, then a Trivy image scan.",
    "iac-security.yml": "Checkov over Terraform, Kubernetes, Dockerfiles and workflows.",
    "terraform-security.yml": "terraform fmt and validate, then Checkov, when the repository holds Terraform.",
    "kubernetes-security.yml": "kube-linter and Kubescape on manifests in k8s/.",
    "kubernetes-iac-security.yml": "Kubescape and kube-linter on any Kubernetes manifest in the repository.",
    "action-security.yml": "zizmor audits every workflow (pinning, permissions, injection).",
    "security-scorecard.yml": "OpenSSF Scorecard, published and uploaded to code scanning.",
    "ci.yml": "Tests, then gates (Trivy, gitleaks), then a container build and scan.",
    "cd.yml": "Manual deploy of a scanned image to Kubernetes, then a ZAP scan of the staging URL.",
    "cloud-security.yml": "Prowler against AWS with the CIS benchmark, using OIDC, run by hand.",
    "dast.yml": "Manual ZAP baseline or full scan of an authorised URL.",
    "zap_dast.yml": "Deploys to EKS with Helm, then picks a ZAP plan by environment.",
    "dast-nikto.yml": "Manual Nikto web scan of an authorised URL."
  },

  guides: {
    playground: {
      what: "A simulated repository and pipeline that run in your browser: Python code, dependencies, a Dockerfile, Terraform, Kubernetes manifests, a CI workflow and git history, plus the scanners that check them. Each scenario is a real kind of finding or incident. Advisory IDs such as PRACTICE-2026-0001 and every key and token are invented practice data.",
      steps: ["Pick a scenario. Groups run from secrets and dependencies to supply chain and incidents.", "Read the story and the goal; the status panel lists what must be true.", "Investigate with the scanner the story names, then fix: edit a file (edit FILE), run fix commands, commit (git commit -am \"...\") and run the pipeline.", "Type hint for up to three hints, each more direct. reset starts again."],
      uses: ["Practise the order of a real response: rotate before you purge, fix before you suppress.", "See why tempting shortcuts fail: deleting a file leaves it in history, continue-on-error hides everything, a skip comment fixes nothing."],
      tips: ["The pipeline runs what is committed, like real CI.", "Up and down arrows recall commands; Tab completes file names.", "Solved scenarios are remembered in this browser only."]
    },
    xray: {
      what: "Paste a GitHub Actions workflow, a Dockerfile, Terraform or a Kubernetes manifest. Every line is explained, risky lines are flagged with a category, and missing essentials are listed. The rules are this site's own and run in your browser.",
      steps: ["Paste, or load an example.", "Choose Explain (or Ctrl+Enter).", "Select a line to read what it does and why it was flagged."],
      uses: ["Review a pull request's pipeline or manifest.", "Learn the reasoning behind each scanner rule."],
      tips: ["Nothing you paste leaves the page; still, do not paste real secrets."]
    },
    doctor: {
      what: "From a scanner finding or an error message to the fix: what it means, which cause you have and how to prove it, the fix for that cause, and how to stop it coming back.",
      steps: ["Paste the error or type a tool name or symptom.", "The best match opens by itself; when there is no exact answer, the page says so.", "Practise it in the playground."],
      uses: ["Triage a failed pipeline quickly.", "Share a link to one entry with a teammate."],
      tips: ["Every entry has its own link: #fix/<id>."]
    },
    cheats: {
      what: "The commands people use for scanning, signing and fixing. Try runs one in the playground, in the scenario it belongs to. Lab marks those that need your own machine or cluster.",
      steps: ["Search by tool or task.", "Copy, or choose Try."],
      uses: ["A quick reference for gitleaks, Trivy, Grype, Syft, cosign, Semgrep, Checkov, kube-bench, ZAP, OSV-Scanner and git filter-repo."],
      tips: ["Replace <placeholders> with your own values."]
    }
  },

  // The secure SDLC for the architecture page: each phase and the controls in it.
  sdlc: {
    phases: [
      ["plan", "Plan", "Decide what to build and how it could be attacked."],
      ["code", "Code", "Write it, with feedback in the editor and at commit."],
      ["build", "Build", "Turn source into artifacts, reproducibly."],
      ["test", "Test", "Check the artifact and the running app."],
      ["release", "Release", "Sign, attest and decide whether it ships."],
      ["deploy", "Deploy", "Let only verified artifacts into the platform."],
      ["operate", "Operate", "Watch, rescan and respond."]
    ],
    controls: [
      { id: "threat", phase: "plan", name: "Threat model", tools: "STRIDE, data-flow diagrams", what: "Find design flaws before code exists. Each threat becomes a requirement, a test or a pipeline check.", fails: "Done once and never revisited; architecture drifts away from the model.", std: "OWASP SAMM (Design: threat assessment); NIST SSDF PW.1", scenarios: ["cmd-injection"] },
      { id: "req", phase: "plan", name: "Security requirements", tools: "OWASP ASVS", what: "Pick an ASVS level and turn its requirements into acceptance criteria.", fails: "Requirements live in a document nobody tests.", std: "OWASP ASVS; NIST SSDF PO.1", scenarios: [] },
      { id: "precommit", phase: "code", name: "Pre-commit secret scan", tools: "gitleaks, push protection", what: "Stops a secret before it enters history, the cheapest moment to catch it.", fails: "Hooks are optional locally; developers skip them with --no-verify. Keep a CI scan too.", std: "NIST SSDF PS.1", workflow: "gitleaks.yml", scenarios: ["hardcoded", "push-protection"] },
      { id: "sast", phase: "code", name: "SAST", tools: "CodeQL, Semgrep", what: "Finds injection and unsafe API use in source, on every pull request.", fails: "Noise leads to blanket suppressions, or the step is set to never fail.", std: "OWASP Top 10:2025 A05 Injection; NIST SSDF PW.7", workflow: "semgrep.yml", scenarios: ["sqli", "xss", "false-positive", "silent-gate"] },
      { id: "sca", phase: "code", name: "Dependency scan (SCA)", tools: "OSV-Scanner, Dependency Review, Trivy", what: "Matches the lock file against advisory databases, including licences and malicious packages.", fails: "No lock file, so what is scanned is not what is built; transitive packages ignored.", std: "OWASP Top 10:2025 A03 Software Supply Chain Failures; NIST SSDF PW.4", workflow: "dependency-review.yml", scenarios: ["vuln-dep", "transitive", "typosquat", "dep-confusion", "license"] },
      { id: "iac", phase: "build", name: "IaC scan", tools: "Checkov, Trivy config, kube-linter", what: "Catches public buckets, open ports, missing encryption and privileged Pods before they exist.", fails: "Skip comments added to make the build pass.", std: "CIS Benchmarks; NIST SSDF PW.9", workflow: "iac-security.yml", scenarios: ["public-bucket", "ssh-open", "privileged", "imdsv1"] },
      { id: "image", phase: "build", name: "Image build and scan", tools: "BuildKit, Trivy, Grype, Hadolint", what: "Small bases, non-root users, no secrets in layers; fails on fixable HIGH and CRITICAL.", fails: "Floating base tags; ignore-unfixed hiding real risk.", std: "CIS Docker Benchmark", workflow: "container-security.yml", scenarios: ["base-image", "root", "docker-layer"] },
      { id: "pipeline", phase: "build", name: "Pipeline hardening", tools: "zizmor, Scorecard, OIDC", what: "Pinned actions, least-privilege tokens, no script injection, no stored cloud keys.", fails: "One compromised action or workflow gets every secret in the repository.", std: "OWASP Top 10 CI/CD Security Risks; SLSA Build track", workflow: "action-security.yml", scenarios: ["unpinned-action", "script-injection", "token-perms", "oidc"] },
      { id: "dast", phase: "test", name: "DAST", tools: "ZAP baseline, Nikto", what: "Tests the running app from outside: headers, reflected input, exposed files.", fails: "Active scans pointed at production; warnings that never fail anything.", std: "OWASP ASVS; NIST SSDF PW.8", workflow: "dast.yml", scenarios: ["dast-headers", "xss"] },
      { id: "sbom", phase: "release", name: "SBOM and attestation", tools: "Syft, cosign attest", what: "A bill of materials per image, attached to its digest.", fails: "Generated but not kept, or not tied to the image that shipped.", std: "NIST SSDF PS.3; SLSA provenance", workflow: "sbom.yml", scenarios: ["missing-sbom", "cve-in-prod"] },
      { id: "sign", phase: "release", name: "Signing", tools: "cosign (Sigstore keyless)", what: "Proves which workflow built the image.", fails: "Signing from laptops, or signatures nobody verifies.", std: "SLSA; NIST SSDF PS.2", scenarios: ["unsigned-image"] },
      { id: "gate", phase: "release", name: "Release gate", tools: "Policy as code, CODEOWNERS", what: "Written thresholds and required checks, with expiring exceptions.", fails: "Thresholds quietly loosened in the same pull request.", std: "OWASP SAMM (Verification); NIST SSDF PW.7", scenarios: ["no-fix", "silent-gate", "trivy-ratelimit", "vex", "branch-protection"] },
      { id: "admission", phase: "deploy", name: "Admission control", tools: "Kyverno, Pod Security Admission", what: "Only signed images, only restricted Pods.", fails: "Left in audit mode forever, or told to ignore digests.", std: "CIS Kubernetes Benchmark", scenarios: ["unsigned-image", "root", "tag-mutability"] },
      { id: "secrets", phase: "deploy", name: "Secret delivery", tools: "Secrets Manager, External Secrets, OIDC", what: "Short-lived or fetched-at-runtime credentials; nothing in git or images.", fails: "Base64 Secrets in git; long-lived keys in CI; passwords in Terraform state.", std: "OWASP Top 10 CI/CD: credential hygiene", scenarios: ["k8s-secret", "oidc", "build-args", "tf-state"] },
      { id: "monitor", phase: "operate", name: "Continuous scanning", tools: "Grype on SBOMs, Dependabot, Scorecard", what: "Shift right: new advisories land after release, so rescan what runs.", fails: "Scanning only at build time; bot pull requests merged blindly or never.", std: "NIST SSDF RV.1", scenarios: ["cve-in-prod", "scorecard", "dependabot"] },
      { id: "posture", phase: "operate", name: "Cloud posture and logs", tools: "Prowler, CloudTrail, GuardDuty", what: "Checks the account against the CIS AWS Foundations Benchmark; keeps complete, verifiable logs.", fails: "Single-region trails; findings nobody reads.", std: "CIS AWS Foundations Benchmark", workflow: "cloud-security.yml", scenarios: ["cloudtrail"] },
      { id: "ir", phase: "operate", name: "Incident response", tools: "Runbooks, CloudTrail, key rotation", what: "Contain, scope, eradicate, recover, learn.", fails: "Deleting the leaked key and missing the attacker's persistence.", std: "NIST SSDF RV.2, RV.3", scenarios: ["leaked-token", "aws-key"] }
    ]
  },

  // Reference answers: exact error, what it means, causes (each with why, check and fix), prevent, practise.
  doctor: [
    { id: "leaked-aws-key", group: "Secrets", title: "gitleaks: AWS access key found in history", tool: "gitleaks",
      error: "RuleID:      aws-access-token\n...\nWRN leaks found: 1",
      meaning: "gitleaks matched its aws-access-token rule: a string shaped like an AWS access key ID (AKIA... for a long-term key) is in a commit. The key ID alone cannot sign requests, but the secret access key is usually committed next to it. Once pushed, anyone who cloned, forked or viewed the repository may have both.",
      causes: [
        { why: "A live key from your own account was committed, usually pasted into a config file or script for a quick test. This is the common case.", check: ["gitleaks git -v --redact   # commit, file and line, without printing the key", "aws sts get-access-key-info --access-key-id <key>   # Account is your account ID: the key is yours", "aws iam get-access-key-last-used --access-key-id <key>   # its user and last use; a recent use you cannot explain means it may already be in use", "aws cloudtrail lookup-events --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=<key>   # what it did: management events, last 90 days, this region only; repeat per region"], fix: "Rotate first: give the app a new key (better, a role), deactivate the leaked one at once (aws iam update-access-key --status Inactive) and delete it once nothing breaks. Deleting it from git does not revoke it. If CloudTrail shows use you do not recognise, follow \"Leaked key already used by an attacker\". Then remove it from code, and purge history in a fresh clone: git filter-repo --replace-text replace.txt, re-add origin, push --force, and ask collaborators to re-clone. Forks, pull request refs and caches keep the old commits, which is why rotation comes first." },
        { why: "The key belongs to another AWS account (a vendor's, a customer's, a former employer's). The rule matches the shape, not the owner.", check: ["aws sts get-access-key-info --access-key-id <key>   # an Account that is not yours"], fix: "Tell that account's owner now, through a channel you trust; only they can revoke it. Then remove it from code and history as above." },
        { why: "It is a documented example key, not a real one. The keys in AWS's documentation end in EXAMPLE and have the same shape.", check: ["gitleaks git -v --redact   # then open that file and line: a key ending in EXAMPLE, in docs or a test fixture"], fix: "Suppress that one finding: add its Fingerprint to .gitleaksignore with a comment saying why. Not a rule-wide allowlist." }
      ],
      prevent: "Pre-commit gitleaks, push protection, and roles or OIDC instead of keys.", scenarios: ["aws-key", "leaked-token"], level: "02" },
    { id: "env-committed", group: "Secrets", title: ".env file committed", tool: "git",
      error: "\tnew file:   .env",
      meaning: "git status lists .env under \"Changes to be committed\" as a new file: git is about to add it. A .env file usually holds passwords and API keys. How far it got decides the fix: only staged, committed locally, or already pushed.",
      causes: [
        { why: "No ignore rule matches .env, so git add . picked it up. /.env only matches the top folder, and .env.local or .env.production need their own pattern.", check: ["git check-ignore -v .env   # prints nothing: no rule ignores it", "git log --oneline --all -- .env   # empty: only staged, never committed"], fix: "git rm --cached .env (your file stays on disk), add .env and .env.* to .gitignore, and keep !.env.example if the template should stay tracked. Nothing left your machine, so nothing needs rotating." },
        { why: "It was forced in with git add -f, which overrides ignore rules.", check: ["git check-ignore -v .env   # names a rule, yet the file is staged: it was added with -f"], fix: "git rm --cached .env. The existing rule then keeps it out." },
        { why: "It was already committed, and maybe pushed. Unstaging no longer removes it: it is in history.", check: ["git log --oneline --all -- .env   # lists commits: it is in history", "git branch -r --contains <commit>   # a remote branch listed: it was pushed"], fix: "Committed, not pushed: take it out of those commits (git commit --amend, or git reset --soft to before it) before you push. Pushed: rotate every value in it first, then git rm --cached .env, fix .gitignore and purge it in a fresh clone: git filter-repo --path .env --invert-paths; push --force." }
      ],
      prevent: "A template file (.env.example) with no values; gitleaks in pre-commit.", scenarios: ["dotenv"], level: "02" },
    { id: "gh013", group: "Secrets", title: "GH013: Repository rule violations found (push protection)", tool: "git push",
      error: "remote: error: GH013: Repository rule violations found for refs/heads/main.\n...\n ! [remote rejected] main -> main (push declined due to repository rule violations)",
      meaning: "GitHub rejected the whole push because a repository rule failed on at least one of the commits being pushed, not only the last one. The remote: lines come from GitHub; the ones after the error name the rule, and for push protection they show the secret type and each commit: <sha> and path: <file>:<line> where it was found. (Without rulesets, a push protection block is GH009: Secrets detected.)",
      causes: [
        { why: "Push protection found a secret in one of the commits. Removing it in a newer commit does not help: the older commit is still part of the push.", check: ["Read the remote: lines   # GITHUB PUSH PROTECTION, a secret type, commit: and path:", "git log --oneline origin/main..HEAD   # every commit this push sends", "git show <sha> -- <path>   # the commit that holds it"], fix: "In the last commit: remove it, git commit -a --amend, push. Older: git rebase -i to edit that commit, or git reset --soft origin/main and recommit. GitHub did not receive the secret, but rotate it anyway if those commits went anywhere else (another remote, a fork, a CI cache). Do not use the bypass URL for a real secret." },
        { why: "Another ruleset rule failed: signed commits required, restricted file paths, extensions or sizes, or a commit message pattern. GH013 is the code for every ruleset rule, not only secrets.", check: ["Read the remote: lines   # a rule such as Commits must have verified signatures", "git log --show-signature origin/main..HEAD   # unsigned commits, if signatures are required"], fix: "Change the commits to meet the rule (sign them, drop the file, reword the message) instead of asking for a bypass." }
      ],
      prevent: "Keep secrets in the environment or a secret store from the first line of a script.", scenarios: ["push-protection"], level: "02" },
    { id: "secret-in-layer", group: "Secrets", title: "trivy: secret found in an image layer", tool: "trivy image",
      error: "CRITICAL: ... (secrets)\n /etc/pip.conf:2 (added by 'COPY pip.conf /etc/pip.conf')",
      meaning: "Trivy's secret scanner found a credential inside the image. (secrets) marks that scanner, and added by 'COPY pip.conf /etc/pip.conf' names the Dockerfile step whose layer holds the file. Every layer is kept in the image and can be extracted by anyone who can pull it.",
      causes: [
        { why: "A file with a credential was copied in, and a later step deleted it. Deleting in a later RUN only hides the file; the earlier layer still contains it.", check: ["trivy image --scanners secret <image>   # the file and the step that added it", "docker history --no-trunc <image>   # a COPY of the file, and a later RUN rm of it"], fix: "Rotate the credential first: every pulled copy of the image has it, and deleting the tag does not reach them. Then mount it only for the step that needs it: RUN --mount=type=secret,id=<id> with docker build --secret id=<id>,env=VAR. Rebuild, then delete the old image versions from the registry." },
        { why: "The token was passed as ARG or ENV. Build args stay in the image history and ENV in the image config, so it leaks without any file, and a file-only scan may not report it.", check: ["trivy image --scanners secret --image-config-scanners secret <image>   # findings in the image config: ENV or history", "docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' <image> | cut -d= -f1   # names of baked-in variables, not values", "docker history --no-trunc <image>   # build-arg values show in RUN lines: do not paste the output"], fix: "Rotate it, use a build secret (above) instead of ARG or ENV, and pass runtime secrets when the container starts, from the platform's secret store." }
      ],
      prevent: ".dockerignore for credential files; image secret scanning in CI.", scenarios: ["docker-layer", "build-args"], level: "06" },
    { id: "critical-cve-fix", group: "Dependencies", title: "Critical vulnerability with a fixed version", tool: "osv-scanner, trivy",
      error: "│ PRACTICE-2026-0001 │ 9.8 │ PyPI │ imgresize │ 2.1.0 │ 2.1.4 │ requirements.txt │",
      meaning: "The scanner matched a package version against an advisory database. The row reads: advisory ID, CVSS score (9.8 is critical), ecosystem, package, installed version, fixed version, and the file it came from. A fixed version (2.1.4) means an upgrade clears it.",
      causes: [
        { why: "The version pinned in your lock file has the advisory, and a release with the fix exists. The scanner reads the lock file, so the file in the row is where to change it.", check: ["osv-scanner scan source -r .   # the row and its fixed version", "pip index versions <package>   # the fixed version is available from your index"], fix: "Change the constraint at its source (requirements.in, package.json) and regenerate the lock: pip-compile --upgrade-package <package>. Run the tests and the pipeline." },
        { why: "The lock file already has the fix, but the scan read an older image or another manifest, so it reports what shipped before.", check: ["docker run --rm <image> pip show <package>   # Version: the one installed in the image you ship"], fix: "Rebuild and redeploy through the pipeline; scan the image you ship, not only the source." },
        { why: "The package is a transitive dependency and its parent's range stops the upgrade, so pip-compile cannot resolve the fixed version.", check: ["grep -n -A3 <package> requirements.txt   # a '# via' line names the parent"], fix: "Upgrade the parent; see \"Vulnerable transitive dependency\"." }
      ],
      prevent: "Dependabot or Renovate pull requests, merged often.", scenarios: ["vuln-dep", "cve-in-prod"], level: "04" },
    { id: "transitive", group: "Dependencies", title: "Vulnerable transitive dependency", tool: "osv-scanner",
      error: "Could not find a version that matches xmlsafe<0.9.3,==0.9.5 (from reportgen==1.8.0, --upgrade-package)",
      meaning: "pip-compile was asked to upgrade a package (--upgrade-package) to a fixed version, but another package's requirement forbids that version. xmlsafe<0.9.3 is reportgen 1.8.0's range, ==0.9.5 is the fix you asked for, and no version satisfies both.",
      causes: [
        { why: "The parent caps the child below the fix, and a newer parent release allows it.", check: ["grep -n -A3 <package> requirements.txt   # the '# via' line names the parent", "pipdeptree -r -p <package>   # every package that requires it, with its range", "pip index versions <parent>   # newer parent releases"], fix: "Upgrade the parent to a version that allows the fixed child: pip-compile --upgrade-package <parent> --upgrade-package <package>. Run the tests." },
        { why: "No parent release allows the fix yet, so upgrading cannot meet both ranges.", check: ["curl -s https://pypi.org/pypi/<parent>/json | python3 -c \"import json,sys; print(json.load(sys.stdin)['info']['requires_dist'])\"   # the newest release still caps the child below the fix"], fix: "Replace the parent, or override the child in a resolver that supports overrides (uv's override-dependencies) and test it. A pip constraints file cannot do this: it only narrows ranges, it never overrides a parent's requirement. Ask the parent's maintainers to widen the range." }
      ],
      prevent: "Keep parents current; small, frequent upgrades.", scenarios: ["transitive"], level: "04" },
    { id: "cve-no-fix", group: "Dependencies", title: "Vulnerability with no fix available", tool: "osv-scanner, trivy",
      error: "│ PRACTICE-2026-0012 │ 7.5 │ PyPI │ pdfstamp │ 4.2.0 │ -- │ requirements.txt │",
      meaning: "The scanner found an advisory for the installed version, and -- in the fixed-version column means no patched release exists yet. Upgrading cannot clear it.",
      causes: [
        { why: "Your use does not reach the vulnerable code, or you can block the input that does. Advisories name a function or an input, and many projects never use it.", check: ["osv-scanner scan source -r .   # the advisory ID", "Read the advisory, then grep your code for the affected function   # no call, or only input you control: not reachable"], fix: "Record a scoped exception: osv-scanner.toml [[IgnoredVulns]] with id, ignoreUntil and reason (or .trivyignore.yaml with id, statement and expired_at). Track it; when the exception expires the gate fails again. Not trivy --ignore-unfixed in the gate: it hides every unfixed finding, including the next one that matters." },
        { why: "Your code does reach it with outside input, so the risk is real today.", check: ["grep -rn <affected function> app/   # called with data from requests, files or other services"], fix: "Mitigate now: validate or block that input, or move to a maintained alternative. Keep the finding open until a fix ships." },
        { why: "A fix exists in a newer release that the advisory database does not list yet.", check: ["pip index versions <package>   # releases newer than the advisory's affected range"], fix: "Read the release notes; if a later release fixes it, upgrade, and report the missing fixed version to the advisory's source." }
      ],
      prevent: "Prefer maintained libraries; have an exception process with owners and expiry.", scenarios: ["no-fix"], level: "11" },
    { id: "license", group: "Dependencies", title: "Forbidden licence in a dependency", tool: "trivy fs --scanners license",
      error: "│ chartforge │ AGPL-3.0-only │ forbidden │ CRITICAL │",
      meaning: "Trivy's licence scanner classified each package's licence. The row reads package, licence, classification and severity. forbidden is the strictest category (Trivy reports it as CRITICAL; restricted is HIGH): your policy does not allow it in what you ship.",
      causes: [
        { why: "The package really is under a licence on your deny list, such as AGPL-3.0, whose terms can require you to publish your own source.", check: ["trivy fs --scanners license .   # the package and its licence", "pip show -v <package>   # License and classifiers as the package declares them; read its LICENSE file too"], fix: "Replace the package, or get a written legal decision before changing the policy." },
        { why: "The metadata is wrong or incomplete: an old classifier, no licence at all (UNKNOWN), or one side of a dual licence. Scanners read metadata, not the licence text.", check: ["pip show -v <package>   # differs from the project's LICENSE file, or offers a choice of licences", "syft <image> -o cyclonedx-json | grep -i license   # what another tool reads"], fix: "Record the real licence with the evidence as a reviewed exception in the scanner's configuration, and ask the project to fix its metadata." }
      ],
      prevent: "Licence checks on pull requests (Dependency Review can deny licences).", scenarios: ["license"], level: "04" },
    { id: "dependency-review-unsupported", group: "Dependencies", title: "Dependency review is not supported on this repository", tool: "dependency-review-action",
      error: "Error: Dependency review is not supported on this repository. Please ensure that Dependency graph is enabled along with GitHub Advanced Security on private repositories",
      meaning: "dependency-review-action compares the dependency graph of a pull request's base and head. GitHub refused because the repository has no dependency graph the action can read.",
      causes: [
        { why: "The dependency graph is off for the repository, so there is nothing to compare.", check: ["Settings > Advanced Security: Dependency graph   # disabled"], fix: "Enable the dependency graph, and run the action on pull_request events: it compares a pull request's base and head." },
        { why: "The repository is private or internal without GitHub Code Security (part of Advanced Security), which the action needs there.", check: ["gh api repos/<owner>/<repo> --jq '.visibility, .security_and_analysis'   # private or internal, with Advanced Security or Code Security disabled"], fix: "Have an organisation owner or security manager turn on Code Security for the repository." }
      ],
      prevent: "Turn on the dependency graph for every repository through the organisation's security configuration.", scenarios: ["license", "vuln-dep"], level: "04" },
    { id: "malicious-package", group: "Dependencies", title: "Malicious or typosquatted package", tool: "osv-scanner",
      error: "PRACTICE-2026-0031: Malicious code in reqeusts (PyPI): a typosquat of requests ...",
      meaning: "OSV has an entry saying this package contains malicious code: it is malware, not a bug. Such packages usually act at install time (setup scripts) or on first import, so if it was installed, assume its code ran.",
      causes: [
        { why: "Typosquat: the name is one letter off a popular package (reqeusts for requests), from a typo in a requirements file or a command.", check: ["osv-scanner scan source -r .   # MAL-... ids are known malicious packages", "git log -p -S <name> -- 'requirements*'   # the commit that added the misspelled name"], fix: "Treat the machine or job that installed it as compromised: rotate every secret it could read, then remove the package and install the intended one." },
        { why: "Dependency confusion: the name is your internal package, but the installer also searched the public index and took a higher version someone published there.", check: ["pip config debug   # the index-url and extra-index-url in effect; they can hold a token, do not paste them", "pip index versions <internal-name> --index-url https://pypi.org/simple   # found on the public index: confusion"], fix: "Rotate what the installing job could read. Then use one index that serves internal names only from inside (a proxy that blocks public copies of them), with no --extra-index-url, and reserve your names on the public index." }
      ],
      prevent: "Lock files with hashes; review new dependencies; scoped or reserved internal names.", scenarios: ["typosquat", "dep-confusion"], level: "05" },
    { id: "unpinned-dependency", group: "Dependencies", title: "Dependencies not pinned", tool: "osv-scanner, pip",
      error: "ERROR: In --require-hashes mode, all requirements must have their versions pinned with ==. These do not:\n    flask>=3.0 from -r requirements.txt (line 1)",
      meaning: "pip is in hash-checking mode: a line in the file has --hash, or --require-hashes was given. In that mode every requirement must be pinned exactly with == and have a hash, so pip stops and lists the lines that do not.",
      causes: [
        { why: "The file has ranges like flask>=3.0. They resolve to different versions over time, so scans and SBOMs no longer describe the build.", check: ["grep -vE '==|^\\s*(#|--hash)' requirements.txt   # requirement lines without an exact pin"], fix: "Generate a lock: pip-compile --generate-hashes requirements.in (npm ci with package-lock.json, and so on), and install only from it." },
        { why: "A transitive package is missing from the hashed file, so pip has to fetch it unpinned. The lock was edited by hand, or generated on another Python version or platform.", check: ["Read the lines after \"These do not:\"   # a package that is not in requirements.txt at all: a missing transitive pin"], fix: "Regenerate the whole lock with pip-compile --generate-hashes on the Python version CI uses, instead of editing it." },
        { why: "Scorecard reports the same problem as pipCommand not pinned by hash: a pip install in a Dockerfile or workflow names packages directly.", check: ["grep -rn 'pip install' Dockerfile .github/workflows   # pip install <name> instead of -r requirements.txt"], fix: "Install from the hashed lock file: pip install --require-hashes -r requirements.txt." }
      ],
      prevent: "CI installs only from the lock file.", scenarios: ["unpinned-deps"], level: "04" },
    { id: "sast-sql", group: "Code", title: "Semgrep: formatted SQL query (SQL injection)", tool: "semgrep",
      error: "❯❯❱ python.lang.security.audit.formatted-sql-query.formatted-sql-query\n   Detected possible formatted SQL query. Use parameterized queries instead.",
      meaning: "Semgrep's formatted-sql-query rule found SQL text built with string formatting (an f-string, % or +) and passed to a database call. If any formatted part comes from a user, they can change the query itself: SQL injection.",
      causes: [
        { why: "Outside input is placed into the SQL text, so the driver sends the attacker's text as part of the query.", check: ["semgrep scan --config p/python app/   # file and line of the query", "Trace each formatted value back   # one comes from a request, a file or another service: injectable"], fix: "Pass values as parameters: cur.execute(\"... WHERE id = %s\", (value,)). The placeholder depends on the driver: %s for psycopg, ? for sqlite3." },
        { why: "The formatted part is an identifier (a table, column or ORDER BY name), which parameters cannot carry.", check: ["Look at what is formatted in   # a table or column name, not a value"], fix: "Choose it from an allowlist and quote it with psycopg.sql.Identifier." },
        { why: "Only constants are formatted in, so it is a false positive.", check: ["Trace each formatted value   # all are literals in the code"], fix: "Prefer parameters anyway; otherwise suppress that one line with the reason: # nosemgrep: <rule-id>. See \"A finding is a false positive\"." }
      ],
      prevent: "An ORM or query builder; SAST on every pull request.", scenarios: ["sqli", "silent-gate"], level: "03" },
    { id: "sast-xss", group: "Code", title: "Semgrep: directly returned format string (XSS)", tool: "semgrep",
      error: "❯❯❱ python.flask.security.audit.directly-returned-format-string.directly-returned-format-string",
      meaning: "Semgrep found a Flask route that returns a string built with formatting. Flask sends a returned string as HTML, so input inside it reaches the browser unescaped and can run as script: reflected cross-site scripting (XSS).",
      causes: [
        { why: "Request input is formatted into the HTML without escaping.", check: ["semgrep scan --config p/python app/   # the route", "curl -s '<url>/search?q=<script>alert(1)</script>'   # the script tag comes back unchanged: exploitable"], fix: "Render with a template (Jinja escapes by default), or escape each value with markupsafe.escape." },
        { why: "Only trusted values are formatted in, or the response is not HTML.", check: ["curl -sI '<url>/search?q=x'   # Content-Type is not text/html, or nothing user-controlled reaches the string"], fix: "Return the right type (jsonify for JSON); if it still matches, suppress that one line with the reason." }
      ],
      prevent: "Templates, not f-strings, for HTML; a Content-Security-Policy as a second layer.", scenarios: ["xss"], level: "03" },
    { id: "code-scanning-disabled", group: "Code", title: "Advanced Security must be enabled to use code scanning", tool: "CodeQL, upload-sarif",
      error: "Error: Advanced Security must be enabled for this repository to use code scanning.",
      meaning: "CodeQL (or another tool through upload-sarif) finished its analysis, but GitHub refused to store the results: the repository does not accept code scanning results. The analysis itself worked.",
      causes: [
        { why: "The repository is private or internal without GitHub Code Security (part of Advanced Security), which code scanning needs there.", check: ["gh api repos/<owner>/<repo> --jq '.visibility, .security_and_analysis'   # private or internal, with Advanced Security or Code Security disabled"], fix: "Have an organisation owner or security manager turn on Code Security for the repository, then re-run the workflow." },
        { why: "Code scanning is switched off for the repository, which can happen on public ones too.", check: ["Settings > Advanced Security (Code security on older pages)   # code scanning not set up"], fix: "Enable code scanning, keep security-events: write on the analysing job only, and re-run the workflow." }
      ],
      prevent: "Enable code scanning through the organisation's security configuration, so new repositories have it from the start.", scenarios: ["sqli"], level: "03" },
    { id: "false-positive", group: "Code", title: "A finding is a false positive", tool: "semgrep, checkov, trivy",
      error: "(a finding you have proven cannot be exploited)",
      meaning: "Scanner rules match patterns in code or config, not intent, so some findings cannot be exploited in your context. Proving that, and suppressing only that one finding, is part of the job.",
      causes: [
        { why: "The flagged value comes from a fixed source: an allowlist, a constant, a validated enum. The rule cannot see that.", check: ["Trace the input to the flagged line   # it never carries outside data: write down why"], fix: "Suppress one rule on one line, with the reason above it: # nosemgrep: <rule-id>, #checkov:skip=<ID>:<reason>, a .trivyignore.yaml entry with statement. Ask a second reviewer." },
        { why: "It is test or example data: a fixture, a documented example key.", check: ["Look at the path   # tests/, docs/ or examples/"], fix: "Mark that line with the reason, or exclude that path for that rule only. Never a bare # nosemgrep, a global rule exclusion, or continue-on-error." },
        { why: "It is not a false positive after all: the safe-looking path has a way round.", check: ["Ask a second reviewer to try to break it   # they find an input that reaches it"], fix: "Fix the code; see the entry for that rule." }
      ],
      prevent: "Review suppressions like code (CODEOWNERS on the files and paths).", scenarios: ["false-positive"], level: "11" },
    { id: "run-as-root", group: "Containers", title: "container has runAsNonRoot and image will run as root", tool: "kubelet",
      error: "Error: container has runAsNonRoot and image will run as root (pod: \"api-...\", container: api)",
      meaning: "The Pod's securityContext says runAsNonRoot: true. Before starting the container, the kubelet checked which user the image runs as, found root (UID 0), and refused to start it. The Pod shows CreateContainerConfigError.",
      causes: [
        { why: "The image has no USER instruction, so it runs as root, often inherited from the base image, and the Pod sets no runAsUser.", check: ["docker inspect --format '{{.Config.User}}' <image>   # empty: root by default", "kubectl get pod <pod> -o jsonpath='{.spec.securityContext.runAsUser} {.spec.containers[*].securityContext.runAsUser}'   # empty: the Pod does not choose a user"], fix: "Add USER 10001 (numeric) to the Dockerfile and make the files the app writes owned by that user; or set runAsUser: 10001 in the securityContext if the image works as that user. Keep runAsNonRoot: true." },
        { why: "The image sets USER 0 or USER root, or the base image does and yours does not override it.", check: ["docker inspect --format '{{.Config.User}}' <image>   # 0 or root"], fix: "A numeric non-root USER in your Dockerfile, after the steps that need root." }
      ],
      prevent: "Hadolint and Trivy config (DS002) in CI.", scenarios: ["root"], level: "06" },
    { id: "non-numeric-user", group: "Containers", title: "image has non-numeric user, cannot verify user is non-root", tool: "kubelet",
      error: "Error: container has runAsNonRoot and image has non-numeric user (app), cannot verify user is non-root",
      meaning: "runAsNonRoot: true makes the kubelet prove the user is not root. The image says USER app, a name, and the kubelet does not read the image's /etc/passwd, so it cannot know app's UID and refuses to start the container.",
      causes: [
        { why: "The Dockerfile names the user instead of giving its number.", check: ["docker inspect --format '{{.Config.User}}' <image>   # a name, such as app"], fix: "USER 10001 in the Dockerfile (create the user with that UID), or runAsUser: 10001 in the securityContext." }
      ],
      prevent: "Always use numeric users in images.", scenarios: ["root"], level: "06" },
    { id: "base-cves", group: "Containers", title: "Image scan: dozens of HIGH and CRITICAL in OS packages", tool: "trivy image, grype",
      error: "Total: 213 (UNKNOWN: 2, LOW: 118, MEDIUM: 61, HIGH: 24, CRITICAL: 5)",
      meaning: "Trivy or Grype counted the known vulnerabilities in the image by severity. In a total this large, most come from operating system packages in the base image, not from your code or your dependencies.",
      causes: [
        { why: "A full OS base image ships hundreds of packages the app never uses, each with its own advisories.", check: ["trivy image --severity HIGH,CRITICAL --pkg-types os <image>   # most findings are OS packages", "docker images <image>   # a size near 1 GB points to a full base"], fix: "Multi-stage build: build in a full image, ship from slim, alpine or distroless." },
        { why: "The base image is old: the fixes exist, but this image was built before them.", check: ["trivy image --severity HIGH,CRITICAL --ignore-unfixed <image>   # what a rebuild on a current base would fix", "docker inspect --format '{{.Created}}' <image>   # built weeks ago"], fix: "Rebuild regularly on a current base, pinned by digest and updated by a bot." },
        { why: "The findings are in your app's packages, not the OS.", check: ["trivy image --pkg-types library <image>   # Python, npm or Java packages"], fix: "Upgrade those dependencies at their source; see \"Critical vulnerability with a fixed version\"." }
      ],
      prevent: "Pin base images by digest and let a bot propose updates.", scenarios: ["base-image"], level: "06" },
    { id: "wheel-build", group: "Containers", title: "Failed to build installable wheels after a base image update", tool: "pip, docker build",
      error: "ERROR: Failed to build installable wheels for some pyproject.toml based projects (imgresize)",
      meaning: "pip found no prebuilt wheel for this package on this Python version and platform, so it tried to build one from source, and that build failed. The real reason is earlier in the log, in the package's build output.",
      causes: [
        { why: "A floating base tag (python:latest, python:3) moved to a newer Python that the package has no wheels for yet and does not build on.", check: ["grep FROM Dockerfile   # a tag without a fixed minor version", "docker run --rm <base> python -V   # newer than the package supports"], fix: "Pin the version you tested, ideally with its digest: FROM python:3.12-slim@sha256:..., or upgrade the package to a release with wheels for it." },
        { why: "The base changed to slim or alpine, which has no compiler or headers, so the source build cannot run.", check: ["Scroll up in the log   # gcc: not found, or Python.h: No such file or directory"], fix: "Install the build tools in a build stage only, build the wheels there, and copy them into the final image." },
        { why: "The base is alpine, which uses musl: manylinux wheels do not apply, so pip builds from source unless the package publishes musllinux wheels.", check: ["grep FROM Dockerfile   # an alpine image", "pip download --only-binary=:all: --platform musllinux_1_2_x86_64 --no-deps <package>   # fails: no musl wheel"], fix: "Use a slim (Debian) base, or build the wheels in an alpine build stage with the tools installed." }
      ],
      prevent: "No :latest in Dockerfiles; DS001 / CKV_DOCKER_7 in CI.", scenarios: ["latest-tag"], level: "06" },
    { id: "public-bucket", group: "Infrastructure as code", title: "CKV_AWS_20: S3 bucket allows public read", tool: "checkov",
      error: "Check: CKV_AWS_20: \"S3 Bucket has an ACL defined which allows public READ access.\"\n\tFAILED for resource: aws_s3_bucket_acl.invoices",
      meaning: "Checkov found an S3 bucket ACL that grants READ to everyone (public-read, the AllUsers group). Anyone on the internet can then list the bucket's objects without signing in.",
      causes: [
        { why: "The Terraform sets acl = \"public-read\" or a grant to AllUsers. It only takes effect if ACLs are enabled and the public access block is off, which the same code often changes to make it apply.", check: ["checkov -d terraform   # CKV_AWS_20 on the bucket's ACL resource", "aws s3api get-public-access-block --bucket <bucket>   # BlockPublicAcls or IgnorePublicAcls false", "aws s3control get-public-access-block --account-id 111122223333   # the account-wide setting"], fix: "Remove the ACL and set object ownership to BucketOwnerEnforced; set all four public access block settings to true. Share single objects with presigned URLs." },
        { why: "The bucket is also, or instead, public through a bucket policy with Principal \"*\". This check does not cover that, so passing CKV_AWS_20 is not proof it is private.", check: ["aws s3api get-bucket-policy-status --bucket <bucket>   # IsPublic: true is what AWS actually evaluates"], fix: "Narrow the policy to named principals or a CloudFront origin access control; BlockPublicPolicy then stops it coming back." },
        { why: "It is meant to be public, such as a static website.", check: ["Read the bucket's purpose in the code or its tags   # website hosting, public assets"], fix: "Serve it through CloudFront with origin access control and keep the bucket private; if it must be public, skip the check on that resource with the reason." }
      ],
      prevent: "Account-level S3 Block Public Access.", scenarios: ["public-bucket"], level: "07" },
    { id: "open-ssh", group: "Infrastructure as code", title: "CKV_AWS_24: SSH open to 0.0.0.0/0", tool: "checkov",
      error: "Check: CKV_AWS_24: \"Ensure no security groups allow ingress from 0.0.0.0:0 to port 22\"",
      meaning: "Checkov found a security group rule that allows TCP port 22 (SSH) from 0.0.0.0/0, every IPv4 address. Internet-wide scanners find open SSH within minutes and try passwords and known exploits.",
      causes: [
        { why: "An ingress rule was opened to everyone for convenience, often while debugging.", check: ["checkov -d terraform   # the resource with CKV_AWS_24", "aws ec2 describe-security-groups --filters Name=ip-permission.from-port,Values=22 Name=ip-permission.cidr,Values=0.0.0.0/0 --query 'SecurityGroups[].GroupId'   # groups in the account open to everyone on 22"], fix: "Remove the rule and use SSM Session Manager, or allow only the VPN range. Moving SSH to another port is not a fix." },
        { why: "The rule opens a port range that includes 22, or all ports, which the check also flags.", check: ["grep -n -B2 -A6 from_port terraform/*.tf   # from_port 0 and to_port 65535, or protocol \"-1\""], fix: "Open only the ports the service needs, from the sources that need them." }
      ],
      prevent: "No inbound admin ports at all; moving SSH to another port is not a fix.", scenarios: ["ssh-open"], level: "07" },
    { id: "unencrypted-storage", group: "Infrastructure as code", title: "CKV_AWS_3 / CKV_AWS_16 / CKV_AWS_19: unencrypted EBS, RDS or S3", tool: "checkov",
      error: "Check: CKV_AWS_3: \"Ensure all data stored in the EBS is securely encrypted\"",
      meaning: "Checkov found an EBS volume (CKV_AWS_3), RDS instance (CKV_AWS_16) or S3 bucket (CKV_AWS_19) without encryption at rest. Anyone who gets a snapshot or the underlying storage can read the data, and most compliance rules require it.",
      causes: [
        { why: "encrypted (EBS) or storage_encrypted (RDS) is false or missing, and missing means false.", check: ["checkov -d terraform   # the resource", "aws ec2 get-ebs-encryption-by-default   # false: new volumes in this region are not encrypted unless asked"], fix: "Set encrypted = true / storage_encrypted = true, with a KMS key if you need your own." },
        { why: "The resource already exists unencrypted. Changing the flag in Terraform forces a new resource, which for a database means a new, empty one if applied carelessly.", check: ["terraform plan -lock=false   # must be replaced"], fix: "Plan first. Snapshot, copy the snapshot with encryption, restore from it and cut over; do not apply a replacement on a live database." },
        { why: "An S3 bucket has no server-side encryption configuration in the code (CKV_AWS_19). AWS has encrypted new objects with SSE-S3 by default since January 2023, but the check asks for the setting to be explicit, and for KMS where your policy requires it.", check: ["grep -n 'aws_s3_bucket_server_side_encryption_configuration' terraform/*.tf   # none for this bucket"], fix: "Add an aws_s3_bucket_server_side_encryption_configuration for the bucket, with sse_algorithm aws:kms (and your key) or AES256." }
      ],
      prevent: "EBS encryption by default in each region, and an explicit encryption block in every bucket module.", scenarios: ["unencrypted"], level: "07" },
    { id: "iam-wildcard", group: "Infrastructure as code", title: "CKV_AWS_62: IAM policy allows * on *", tool: "checkov, trivy config",
      error: "Check: CKV_AWS_62: \"Ensure IAM policies that allow full \"*-*\" administrative privileges are not created\"",
      meaning: "Checkov found an IAM policy statement with Action \"*\" on Resource \"*\": full administrator access. Whoever holds it (a role, a user, a CI job) can do anything in the account, including granting themselves more.",
      causes: [
        { why: "It was a quick fix for an AccessDenied error: widening to * made the error go away.", check: ["checkov -d terraform   # the policy", "git log -p -S 'Action' -- terraform/   # the commit that widened it, and the error it was fixing"], fix: "Name the actions and resources the code needs. IAM Access Analyzer can generate a policy from the role's CloudTrail activity." },
        { why: "It is meant as an admin role, but it is attached to something that is not a person (CI, an app).", check: ["aws iam list-entities-for-policy --policy-arn <arn>   # roles and users that have it"], fix: "Keep admin for break-glass human roles with MFA; give CI and apps their own narrow roles." }
      ],
      prevent: "Review IAM changes like code; permission boundaries.", scenarios: ["iam-wildcard"], level: "07" },
    { id: "privileged-pod", group: "Kubernetes", title: "kube-linter: privileged container or docker.sock mounted", tool: "kube-linter",
      error: "container \"debug\" is privileged (check: privileged-container, remediation: Do not run your container as privileged unless it is required.)",
      meaning: "kube-linter found a container with securityContext.privileged: true, or a hostPath mount of the container runtime socket. Either gives the container root on the node: it can reach every other container and the node's files.",
      causes: [
        { why: "A debug or tooling sidecar was left in the manifest with privileged: true.", check: ["kube-linter lint k8s/   # privileged-container and the container's name", "grep -rn 'privileged: true' k8s/"], fix: "Remove the sidecar; use kubectl debug for live debugging." },
        { why: "A container mounts /var/run/docker.sock (or containerd's socket) to build or inspect images. Control of the runtime is control of the node.", check: ["grep -rn -A3 hostPath k8s/   # docker.sock or containerd.sock"], fix: "Build images in CI, or with a rootless builder (BuildKit rootless) that needs no socket." },
        { why: "A node agent (network plugin, storage driver, monitoring) really needs it.", check: ["kubectl get ds -A   # a vendor DaemonSet"], fix: "Run it in its own namespace with privileged allowed only there, and keep restricted everywhere else." }
      ],
      prevent: "Pod Security Admission enforce: restricted on the namespace.", scenarios: ["privileged"], level: "08" },
    { id: "pod-security", group: "Kubernetes", title: "violates PodSecurity \"restricted:latest\"", tool: "Pod Security Admission",
      error: "Error from server (Forbidden): error when creating \"deploy.yaml\": pods \"api\" is forbidden: violates PodSecurity \"restricted:latest\": allowPrivilegeEscalation != false (container \"api\" must set securityContext.allowPrivilegeEscalation=false), runAsNonRoot != true (pod or container \"api\" must set securityContext.runAsNonRoot=true)",
      meaning: "Pod Security Admission rejected the Pod. The namespace has the label pod-security.kubernetes.io/enforce=restricted, and the message lists each rule of the restricted profile the Pod breaks, with the field to set: here allowPrivilegeEscalation and runAsNonRoot.",
      causes: [
        { why: "The Pod spec does not set the fields the restricted profile requires; a field left out counts as not set.", check: ["kubectl get ns <namespace> --show-labels   # pod-security.kubernetes.io/enforce=restricted", "kubectl label --dry-run=server --overwrite ns <namespace> pod-security.kubernetes.io/enforce=restricted   # warns for each running Pod that would fail"], fix: "Fix the Pod, not the namespace: runAsNonRoot: true and a numeric runAsUser, allowPrivilegeEscalation: false, capabilities drop ALL, seccompProfile type RuntimeDefault. Do not lower the namespace label to make it pass." },
        { why: "It came through a Deployment: kubectl only warned (would violate PodSecurity), and the ReplicaSet then failed to create Pods, so the Deployment looks applied but has none.", check: ["kubectl get events -n <namespace> --field-selector reason=FailedCreate   # the same violates PodSecurity message"], fix: "The same fix in the Deployment's Pod template; the ReplicaSet then creates the Pods." },
        { why: "The image runs as root, so with the fields set it still fails at start (runAsNonRoot).", check: ["docker inspect --format '{{.Config.User}}' <image>   # empty, 0 or root"], fix: "Build the image with a numeric USER so it can run that way." }
      ],
      prevent: "Check manifests against the restricted profile in CI (kube-linter, conftest) and use the warn label in staging first.", scenarios: ["root", "privileged"], level: "08" },
    { id: "no-netpol", group: "Kubernetes", title: "conftest: namespace has no default-deny NetworkPolicy", tool: "conftest",
      error: "FAIL - k8s/deployment.yaml - main - namespace \"shop\" has no default-deny NetworkPolicy",
      meaning: "A conftest (OPA) policy in this repository requires each namespace to have a NetworkPolicy that denies traffic by default. Kubernetes allows all Pod-to-Pod traffic, across namespaces, until a policy selects a Pod.",
      causes: [
        { why: "No NetworkPolicy exists for the namespace, so every Pod can reach every other Pod, the database included.", check: ["kubectl get networkpolicy -n shop   # No resources found", "kubectl exec -n other deploy/x -- nc -zv -w 3 postgres.shop 5432   # succeeded: reachable from another namespace"], fix: "A default-deny-ingress policy (podSelector: {}, policyTypes: [Ingress]), then explicit allows for each flow: ingress controller, monitoring, app to database." },
        { why: "The policy existed and was deleted, or moved to a folder conftest does not read.", check: ["git log --diff-filter=D --oneline -- k8s/networkpolicy.yaml   # the commit that deleted it"], fix: "Restore it with git revert of that commit, or move it back to the folder conftest tests." },
        { why: "Policies exist but do nothing: the cluster's network plugin does not enforce them (flannel alone, for example). The API accepts them anyway.", check: ["kubectl get networkpolicy -n shop   # a deny policy is listed", "kubectl exec -n other deploy/x -- nc -zv -w 3 postgres.shop 5432   # still succeeds: not enforced"], fix: "Use a network plugin that enforces NetworkPolicy (Calico, Cilium, or your cloud's option), and test a deny after setting it up." }
      ],
      prevent: "A policy check in CI and an allow rule added with each new flow.", scenarios: ["netpol"], level: "08" },
    { id: "cluster-admin", group: "Kubernetes", title: "ServiceAccount bound to cluster-admin", tool: "kube-linter",
      error: "cluster-admin role is bound to the service account api (check: cluster-admin-role-binding, ...)",
      meaning: "kube-linter found a binding that gives a ServiceAccount the cluster-admin role: every Pod using that account can do anything in every namespace, including reading all Secrets.",
      causes: [
        { why: "A forbidden error (cannot get resource ...) was fixed with the biggest role instead of the one permission that was missing.", check: ["kubectl auth can-i --list --as=system:serviceaccount:<ns>:<sa> -n <ns>   # *.* with every verb", "kubectl logs deploy/<app> --previous   # the original forbidden message names the verb and resource it needed"], fix: "A Role with the exact verbs and resources (and resourceNames), and a RoleBinding in that namespace; delete the cluster-admin binding." },
        { why: "A Helm chart or operator asked for it at install.", check: ["kubectl get clusterrolebinding -o wide | grep cluster-admin   # the binding and its subjects"], fix: "Use the chart's RBAC values to scope it, or ask the vendor what it needs; do not accept cluster-admin for an app." }
      ],
      prevent: "Review RBAC changes; kubectl auth can-i in tests.", scenarios: ["rbac"], level: "08" },
    { id: "secret-in-git-k8s", group: "Kubernetes", title: "Kubernetes Secret committed to git", tool: "conftest, gitleaks",
      error: "FAIL - k8s/secret.yaml - main - Secret \"orders-db\" is committed to git; create it from the secret store",
      meaning: "A conftest policy in this repository rejects any kind: Secret manifest in git. The values under data: are base64, an encoding anyone can reverse (base64 -d), not encryption, so everyone who can read the repository has them.",
      causes: [
        { why: "A Secret with real values was committed, usually to make a deploy work.", check: ["git log --stat -- k8s/secret.yaml   # when it was added", "git branch -r --contains <commit>   # pushed: treat the values as exposed", "Do not decode the real values to check them."], fix: "Rotate every value first, then remove the file and purge it from history. Sync from a secret store (External Secrets) or commit it encrypted (Sealed Secrets, SOPS)." },
        { why: "The values are placeholders or already encrypted (a SOPS file), and the policy only looks at kind.", check: ["grep -n -E '^kind:|^sops:' k8s/secret.yaml   # a sops: block: encrypted"], fix: "Keep it, and let the policy allow SOPS-encrypted files and SealedSecret objects." }
      ],
      prevent: "A policy that rejects kind: Secret in the repository.", scenarios: ["k8s-secret"], level: "08" },
    { id: "unpinned-action", group: "CI/CD and supply chain", title: "zizmor: unpinned action reference", tool: "zizmor",
      error: "error[unpinned-uses]: unpinned action reference",
      meaning: "zizmor found a uses: line that names an action by tag or branch (owner/action@v1). Whoever controls that repository can move the tag to new code, and your workflow then runs it, with your token and secrets.",
      causes: [
        { why: "The action is referenced by a tag or branch, as most examples show.", check: ["zizmor .github/workflows/   # each unpinned uses: line", "git ls-remote https://github.com/<owner>/<action> 'refs/tags/<tag>*'   # the SHA to pin to"], fix: "uses: owner/action@<40-char sha> # vX.Y.Z. For an annotated tag, take the SHA on the ^{} line: that is the commit." },
        { why: "A docker:// action or container image is referenced by tag.", check: ["grep -n 'docker://' .github/workflows/*.yml   # an image:tag without @sha256:"], fix: "Pin the image by digest: docker://image@sha256:..." }
      ],
      prevent: "Dependabot for github-actions; an org policy requiring SHA pinning.", scenarios: ["unpinned-action"], level: "09" },
    { id: "unresolvable-sha", group: "CI/CD and supply chain", title: "Unable to resolve action, unable to find version", tool: "GitHub Actions",
      error: "Error: Unable to resolve action `actions/setup-python@1111...`, unable to find version `1111...`",
      meaning: "The runner tried to download the action at the ref after the @, and GitHub found no commit with that SHA in that repository, so the job failed before any step ran.",
      causes: [
        { why: "The SHA is a tag object, not a commit: annotated tags have their own SHA, which git ls-remote shows on the line without ^{}.", check: ["git ls-remote https://github.com/actions/setup-python 'refs/tags/<tag>*'   # your SHA is on the line without ^{}: a tag object"], fix: "Use the SHA on the ^{} line, which is the commit." },
        { why: "A typo, a shortened SHA, or a SHA copied from another repository.", check: ["gh api repos/<owner>/<action>/commits/<sha> --jq .sha   # Not Found or No commit found: not in that repository"], fix: "Copy the SHA again from git ls-remote of the right repository, or let Dependabot or Renovate write the pins." },
        { why: "The repository was renamed, deleted or made private.", check: ["gh api repos/<owner>/<action> --jq .full_name   # another name, or Not Found"], fix: "Point at the current repository, or move to a maintained action, pinned by SHA." }
      ],
      prevent: "Let a bot write pins.", scenarios: ["unpinned-action"], level: "09" },
    { id: "template-injection", group: "CI/CD and supply chain", title: "zizmor: code injection via template expansion", tool: "zizmor",
      error: "error[template-injection]: code injection via template expansion",
      meaning: "zizmor found ${{ ... }} with data an outsider controls (an issue title, a branch name, a pull request body) inside a run: script. GitHub pastes the text into the script before the shell starts, so a title like \"; curl ... | sh\" becomes a command, run with the job's token and secrets.",
      causes: [
        { why: "An event field is expanded directly in run:. Quoting does not help: the substitution happens before the shell parses anything.", check: ["zizmor .github/workflows/   # the line and the expression"], fix: "Pass it through the environment: env: TITLE: ${{ github.event.issue.title }}, then \"$TITLE\" in the script, quoted." },
        { why: "The same inside actions/github-script's script: input, which runs as JavaScript.", check: ["grep -n -A6 github-script .github/workflows/*.yml   # ${{ github.event... }} inside script:"], fix: "Read it from context.payload in the script, or pass it through env and process.env." }
      ],
      prevent: "Never expand event fields in run:.", scenarios: ["script-injection"], level: "09" },
    { id: "excessive-permissions", group: "CI/CD and supply chain", title: "zizmor: overly broad permissions", tool: "zizmor, Scorecard",
      error: "warning[excessive-permissions]: overly broad permissions",
      meaning: "zizmor found a workflow or job whose GITHUB_TOKEN can do more than it needs. If any step is compromised, that token can push code, change releases or approve pull requests.",
      causes: [
        { why: "permissions: write-all at the top or on a job. zizmor reports this as error.", check: ["zizmor .github/workflows/   # error[excessive-permissions], uses write-all permissions"], fix: "permissions: contents: read at the top; add packages: write or id-token: write only on the job that needs it." },
        { why: "No permissions block, so the token gets the repository default, which may be write for everything. zizmor reports this as warning: default permissions used due to no permissions: block.", check: ["gh api repos/<owner>/<repo>/actions/permissions/workflow   # default_workflow_permissions: write"], fix: "Add permissions: contents: read to the workflow, and set the repository default to read-only." }
      ],
      prevent: "Set the repository default to read-only.", scenarios: ["token-perms", "scorecard"], level: "09" },
    { id: "ghcr-denied", group: "CI/CD and supply chain", title: "denied: installation not allowed to Write organization package", tool: "docker push (GHCR)",
      error: "denied: installation not allowed to Write organization package",
      meaning: "GitHub Container Registry refused the push. installation means the job's GITHUB_TOKEN (it belongs to the GitHub Actions app installation), and Write organization package means that token has no write access to this package.",
      causes: [
        { why: "The job's GITHUB_TOKEN lacks packages: write, because the workflow sets permissions without it.", check: ["grep -n -A4 permissions .github/workflows/ci.yml   # no packages: write on the job that pushes", "In the run log, Set up job > GITHUB_TOKEN Permissions   # Packages: read"], fix: "Add permissions: packages: write to that job only." },
        { why: "The package already exists and this repository has no write access to it: it was first pushed from another repository or by a person.", check: ["The package's settings > Manage Actions access   # this repository missing, or without the Write role"], fix: "Add the repository with the Write role there, or connect the package to the repository. Not a personal access token." }
      ],
      prevent: "Per-job permissions.", scenarios: ["token-perms"], level: "09" },
    { id: "resource-not-accessible", group: "CI/CD and supply chain", title: "Resource not accessible by integration (GITHUB_TOKEN)", tool: "GitHub Actions",
      error: "RequestError [HttpError]: Resource not accessible by integration",
      meaning: "A step called the GitHub API with the job's GITHUB_TOKEN, and GitHub said that token may not do this. integration means the GitHub Actions app the token belongs to. It is a permission problem, not a missing resource.",
      causes: [
        { why: "The job's permissions lack the one the call needs: issues: write or pull-requests: write to comment, security-events: write to upload SARIF, contents: write to push.", check: ["grep -n -A6 permissions .github/workflows/<workflow>.yml   # the permission is missing", "In the run log, Set up job > GITHUB_TOKEN Permissions   # what the token actually had"], fix: "Add the one permission the step needs to that job, for example permissions: pull-requests: write." },
        { why: "The run comes from a pull request from a fork (or from Dependabot): GitHub makes the token read-only whatever the workflow asks for.", check: ["In the run log, Set up job > GITHUB_TOKEN Permissions   # all read although the workflow asks for write"], fix: "Do not switch to pull_request_target with a checkout of the pull request's code. Split the work: a read-only job on pull_request, and a separate trusted workflow that comments without running fork code." },
        { why: "A job-level permissions block replaced the workflow-level one, so a permission set at the top is missing in that job.", check: ["grep -n permissions .github/workflows/<workflow>.yml   # blocks both at the top and on the job"], fix: "List every permission the job needs on the job itself." }
      ],
      prevent: "Default the workflow to permissions: contents: read and grant more per job.", scenarios: ["token-perms"], level: "09" },
    { id: "oidc-id-token", group: "CI/CD and supply chain", title: "Credentials could not be loaded (OIDC id-token missing)", tool: "aws-actions/configure-aws-credentials",
      error: "It looks like you might be trying to authenticate with OIDC. Did you mean to set the `id-token` permission?\nError: Credentials could not be loaded, please check your action inputs: Could not load credentials from any providers",
      meaning: "configure-aws-credentials was given role-to-assume but could not get a GitHub OIDC token to exchange, so it fell back to looking for keys and found none. The first line is the action's own hint: the job may not request an ID token.",
      causes: [
        { why: "The job has no permissions: id-token: write, so the runner gets no way to request a token.", check: ["grep -n -B2 -A6 configure-aws-credentials .github/workflows/*.yml   # no id-token: write for that job", "In the run log, Set up job > GITHUB_TOKEN Permissions   # no IdToken: write"], fix: "Add id-token: write (with contents: read) to that job. Check the role's trust policy names this repository and branch." },
        { why: "id-token: write is set for the workflow, but the job has its own permissions block, which replaces the workflow's.", check: ["grep -n -A4 permissions .github/workflows/<workflow>.yml   # a job-level block without id-token"], fix: "Add id-token: write to the job's block." },
        { why: "The job is in a reusable workflow, and the calling job did not grant id-token: write; a called workflow cannot have more than its caller.", check: ["grep -n -B4 -A4 'uses: ./.github/workflows' .github/workflows/*.yml   # the calling job's permissions"], fix: "Grant id-token: write on the calling job too." }
      ],
      prevent: "OIDC for every cloud, no stored keys.", scenarios: ["oidc"], level: "09" },
    { id: "oidc-assume-role", group: "CI/CD and supply chain", title: "Could not assume role with OIDC: Not authorized to perform sts:AssumeRoleWithWebIdentity", tool: "aws-actions/configure-aws-credentials",
      error: "Error: Could not assume role with OIDC: Not authorized to perform sts:AssumeRoleWithWebIdentity",
      meaning: "The job got a GitHub OIDC token and asked AWS STS to exchange it for the role's credentials (AssumeRoleWithWebIdentity). AWS refused: the role's trust policy did not accept this token, or the role is not the one you think.",
      causes: [
        { why: "The trust policy's sub condition names another repository, branch or environment. A job with environment: prod sends repo:<owner>/<repo>:environment:prod, not a ref, and a pull request sends repo:<owner>/<repo>:pull_request.", check: ["aws iam get-role --role-name <role> --query Role.AssumeRolePolicyDocument   # the sub and aud conditions", "Compare token.actions.githubusercontent.com:sub with the job   # repository, ref, or the environment if the job has one"], fix: "Make the condition match exactly: StringEquals token.actions.githubusercontent.com:sub = repo:<owner>/<repo>:ref:refs/heads/main (or :environment:<name>). Do not widen sub to repo:<owner>/* or * to make it pass." },
        { why: "The aud condition is not sts.amazonaws.com, or the action was given another audience.", check: ["aws iam get-role --role-name <role> --query Role.AssumeRolePolicyDocument   # token.actions.githubusercontent.com:aud is something else"], fix: "Set aud to sts.amazonaws.com and leave the action's audience at its default." },
        { why: "The account has no IAM OIDC provider for GitHub, or the trust policy's Federated ARN names another account. The message then says No OpenIDConnect provider found.", check: ["aws iam list-open-id-connect-providers   # no token.actions.githubusercontent.com"], fix: "Create the IAM OIDC provider for https://token.actions.githubusercontent.com with audience sts.amazonaws.com." },
        { why: "role-to-assume is the wrong ARN: another account, a typo, or a deleted role.", check: ["grep -n role-to-assume .github/workflows/*.yml   # compare account ID and name with aws iam get-role"], fix: "Fix the ARN; keep it in one variable rather than in many workflows." }
      ],
      prevent: "Keep roles and trust policies in Terraform, one role per repository and environment.", scenarios: ["oidc"], level: "09" },
    { id: "secret-in-logs", group: "CI/CD and supply chain", title: "A secret appears in CI logs (base64 or transformed)", tool: "GitHub Actions",
      error: "Run echo \"$PIP_TOKEN\" | base64\nUFJBQ1RJQ0Ut...",
      meaning: "GitHub masks a secret's exact value in logs as ***. Here the step printed the secret base64-encoded, which is a different string, so it appears in clear and anyone with read access to the logs can decode it.",
      causes: [
        { why: "A debug step printed the secret transformed (base64, reversed, split, URL-encoded). Masking only matches the exact value.", check: ["gh run view <id> --log | grep -n -A1 base64   # the step and the encoded line; it is the secret, do not paste it"], fix: "Rotate the secret first and update it where CI reads it. Then remove the step and delete the affected runs: gh run delete <id>." },
        { why: "A value derived from a secret (a token fetched at run time, a field of a JSON secret) was never registered for masking.", check: ["grep -n add-mask .github/workflows/*.yml   # nothing before the value is used"], fix: "Rotate it, register it with ::add-mask:: as soon as it is created, and never print it." }
      ],
      prevent: "Never print secrets; review debug steps.", scenarios: ["log-leak"], level: "09" },
    { id: "pr-target", group: "CI/CD and supply chain", title: "Scorecard: Dangerous-Workflow 0 (pull_request_target)", tool: "Scorecard, zizmor",
      error: "| 0 / 10  | Dangerous-Workflow     | dangerous workflow patterns detected |",
      meaning: "OpenSSF Scorecard scored Dangerous-Workflow 0 out of 10: at least one workflow runs untrusted code with access to secrets or a write token.",
      causes: [
        { why: "A pull_request_target (or workflow_run) workflow checks out the pull request's code and runs it. That trigger runs with secrets and a write token, so fork code gets them.", check: ["zizmor .github/workflows/   # dangerous-triggers", "grep -n -A12 pull_request_target .github/workflows/*.yml   # a checkout with ref: github.event.pull_request.head.sha or head.ref"], fix: "Use on: pull_request for anything that runs pull request code; keep pull_request_target for metadata only (labels, comments), with no checkout of the pull request." },
        { why: "Script injection: an untrusted ${{ github.event... }} is expanded inside run:.", check: ["zizmor .github/workflows/   # template-injection"], fix: "Pass it through env: and use \"$VAR\"; see \"zizmor: code injection via template expansion\"." }
      ],
      prevent: "Keep pull_request_target for metadata only.", scenarios: ["scorecard"], level: "10" },
    { id: "trivy-ratelimit", group: "CI/CD and supply chain", title: "trivy: TOOMANYREQUESTS downloading the vulnerability DB", tool: "trivy",
      error: "FATAL\tFatal error\trun error: init error: DB error: failed to download vulnerability DB ...\n\t* GET https://ghcr.io/v2/aquasecurity/trivy-db/manifests/2: TOOMANYREQUESTS: retry-after: 663.26µs, allowed: 44000/minute",
      meaning: "Before scanning, Trivy downloads its vulnerability database from a container registry. The registry answered TOOMANYREQUESTS: too many anonymous downloads from your address, so Trivy stopped.",
      causes: [
        { why: "Shared CI runners share addresses, and every job downloads the database again.", check: ["grep -rn -B2 -A6 'actions/cache' .github/workflows   # no cache for Trivy's cache directory"], fix: "Cache the database between runs." },
        { why: "The scan pulls from ghcr.io only: an older Trivy, or --db-repository (TRIVY_DB_REPOSITORY) set to ghcr.io. Recent versions try mirror.gcr.io first and fall back to ghcr.io.", check: ["trivy --version", "grep -rn 'db-repository\\|TRIVY_DB_REPOSITORY' .github/workflows   # pinned to ghcr.io"], fix: "Use mirrors, in order: --db-repository mirror.gcr.io/aquasec/trivy-db:2,public.ecr.aws/aquasecurity/trivy-db:2, or upgrade Trivy." }
      ],
      prevent: "Mirror and cache every scanner database; never continue-on-error.", scenarios: ["trivy-ratelimit"], level: "11" },
    { id: "skip-db-update", group: "CI/CD and supply chain", title: "--skip-db-update cannot be specified on the first run", tool: "trivy",
      error: "FATAL\tFatal error\tflag error: --skip-db-update cannot be specified on the first run",
      meaning: "--skip-db-update tells Trivy to use the database it already has, and Trivy found none in its cache directory, so it has nothing to scan with.",
      causes: [
        { why: "A fresh runner has an empty cache, and the job skips the download.", check: ["ls ~/.cache/trivy/db   # No such file or directory: no database"], fix: "Restore the cache before the scan, or download from a mirror on the first run." },
        { why: "A cache is restored, but to another path than Trivy reads (--cache-dir or TRIVY_CACHE_DIR; ~/.cache/trivy by default).", check: ["grep -rn 'cache-dir\\|TRIVY_CACHE_DIR\\|path:' .github/workflows   # the restored path and Trivy's path differ"], fix: "Restore the cache to the path Trivy reads, or pass that path with --cache-dir." },
        { why: "The cache key missed, so nothing was restored.", check: ["In the run log, the cache step   # Cache not found for input keys"], fix: "Add restore-keys so yesterday's database is restored when today's is missing." }
      ],
      prevent: "Cache keyed by date.", scenarios: ["trivy-ratelimit"], level: "11" },
    { id: "dockerhub-ratelimit", group: "CI/CD and supply chain", title: "toomanyrequests: You have reached your pull rate limit (Docker Hub)", tool: "docker pull, docker build",
      error: "toomanyrequests: You have reached your pull rate limit. You may increase the limit by authenticating and upgrading: https://www.docker.com/increase-rate-limit",
      meaning: "Docker Hub refused the pull because the pull limit was reached. Anonymous pulls are counted per IP address; logged-in pulls are counted per account, with a higher limit.",
      causes: [
        { why: "The job pulls without logging in, and shared CI runners share addresses, so other people's pulls count against the same limit.", check: ["grep -rn 'FROM\\|image:' Dockerfile .github/workflows   # images from Docker Hub", "grep -rn docker/login-action .github/workflows   # no login in the job that pulls"], fix: "Log in before pulling: docker/login-action with a Docker Hub access token kept as a secret (not the account password)." },
        { why: "The job logs in, but after the pull or in another job, or the account's own limit is used up.", check: ["The order of steps in the run log   # the login comes after the failing pull, or is missing in this job"], fix: "Log in first in every job that pulls. For heavy use, pull from a mirror (mirror.gcr.io/library/<image> or public.ecr.aws/docker/library/<image>, pinned by digest) and cache the build so unchanged layers are not pulled again." }
      ],
      prevent: "Copy the base images you depend on into your own registry and pin them by digest.", scenarios: ["trivy-ratelimit", "latest-tag"], level: "11" },
    { id: "pip-401", group: "CI/CD and supply chain", title: "401 Client Error: Unauthorized from the package index", tool: "pip",
      error: "ERROR: 401 Client Error: Unauthorized for url: https://pypi.fernleaf.internal/simple/fernleaf-billing/",
      meaning: "pip asked the private index for the package's page and got HTTP 401 Unauthorized: the request had no valid credentials. (A 403 would mean the credentials were valid but not allowed this package.)",
      causes: [
        { why: "The CI secret is stale, usually right after the token was rotated, so pip sends a revoked token.", check: ["gh secret list   # when each secret was last updated", "aws secretsmanager describe-secret --secret-id <id> --query '[LastChangedDate,LastRotatedDate]'   # changed after the CI secret was set"], fix: "Update the CI secret with the current value: gh secret set NAME, which reads it from stdin, so it is not on the command line." },
        { why: "The token is empty because this run cannot read the secret: a pull request from a fork, a Dependabot run (which gets Dependabot secrets, not Actions secrets), or an environment secret in a job without that environment.", check: ["In the job: test -n \"$PIP_TOKEN\" && echo set || echo empty   # empty: the secret did not reach the job"], fix: "Give that kind of run the secret (add it as a Dependabot secret, or set the job's environment), or do not run the step there." },
        { why: "The credentials are right but sent wrongly: the wrong user name for that index, or another index URL than the one holding the token.", check: ["pip config debug   # the index-url in effect; it can hold a token, do not paste it"], fix: "Use the user name the index documents for tokens, and set the URL in one place (PIP_INDEX_URL built from the secret)." }
      ],
      prevent: "Fetch the token at run time (OIDC to the secret store) instead of copying it.", scenarios: ["build-args", "log-leak"], level: "09" },
    { id: "no-signatures", group: "CI/CD and supply chain", title: "cosign: no signatures found / no matching signatures", tool: "cosign, Kyverno",
      error: "Error: no signatures found\nmain.go:74: error during command execution: no signatures found",
      meaning: "cosign looked up signatures for the image's digest and found none at all. Signatures belong to a digest, not a tag, so this is about the exact image bytes you asked about. (Signed by another identity gives no matching signatures instead: see the next entry.)",
      causes: [
        { why: "The image was never signed: built on a laptop, or in a job without a signing step.", check: ["cosign tree <image>   # no signatures listed"], fix: "Sign in CI (keyless) and deploy what CI built." },
        { why: "The tag now points to a rebuild that was not signed, or one digest was signed and another verified (a multi-arch index against one platform's image).", check: ["docker buildx imagetools inspect <image>   # the digest the tag resolves to now; compare with the digest CI signed (in the CI log)"], fix: "Deploy and verify by digest, and sign the digest your deployments use." },
        { why: "The signature was stored in another repository (COSIGN_REPOSITORY), so cosign does not look for it there.", check: ["grep -rn COSIGN_REPOSITORY .github/workflows   # set when signing"], fix: "Set the same COSIGN_REPOSITORY when verifying, and give the verifier read access to it." }
      ],
      prevent: "Admission control in enforce mode.", scenarios: ["unsigned-image"], level: "10" },
    { id: "cosign-identity", group: "CI/CD and supply chain", title: "cosign: none of the expected identities matched what was in the certificate", tool: "cosign, Kyverno",
      error: "Error: no matching signatures: none of the expected identities matched what was in the certificate, got subjects [https://github.com/app/api/.github/workflows/release.yml@refs/tags/v1.4.0] with issuer https://token.actions.githubusercontent.com",
      meaning: "The image is signed, and cosign read the signing certificate, but its identity is not the one you asked for. got subjects [...] is the identity that actually signed: for GitHub keyless signing, the workflow file and the ref that ran it.",
      causes: [
        { why: "The trusted workflow signed it, but from another ref: a tag build signs as @refs/tags/v1.4.0, a main build as @refs/heads/main, and you asked for the other.", check: ["Read got subjects   # the same workflow, a different ref"], fix: "Name it exactly: --certificate-identity https://github.com/<owner>/<repo>/.github/workflows/release.yml@refs/tags/<tag>, or --certificate-identity-regexp anchored to that workflow for all tags, with --certificate-oidc-issuer https://token.actions.githubusercontent.com." },
        { why: "Another workflow or repository signed it, for example a test workflow or a fork.", check: ["Read got subjects   # another workflow file or repository"], fix: "Do not deploy it: rebuild and sign it in the release workflow. Never widen the identity to .* to make verification pass." },
        { why: "A reusable workflow did the signing, so the certificate names that workflow, not the one that called it.", check: ["Read got subjects   # a workflow path in another repository, or a shared workflow"], fix: "Trust the reusable workflow's identity, pinned to its ref." }
      ],
      prevent: "One release workflow signs; the admission policy names that workflow and its ref.", scenarios: ["unsigned-image"], level: "10" },
    { id: "kyverno-denied", group: "CI/CD and supply chain", title: "admission webhook denied the request: failed to verify image", tool: "Kyverno",
      error: "admission webhook \"mutate.kyverno.svc-fail\" denied the request: ... failed to verify image ...: no signatures found",
      meaning: "Kyverno's admission webhook checked the image's signature against the cluster policy before admitting the Pod, and refused it. The text after failed to verify image says why: here, no signatures found.",
      causes: [
        { why: "The image has no signature from the identity the policy trusts: built outside CI, or a tag that moved to an unsigned rebuild.", check: ["kubectl get clusterpolicy   # the verifyImages policy", "cosign verify --certificate-identity <identity from the policy> --certificate-oidc-issuer https://token.actions.githubusercontent.com <image>   # fails here too: not signed by it"], fix: "Deploy an image built and signed by CI; do not switch the policy to Audit." },
        { why: "Kyverno could not read the registry (a private registry without credentials for Kyverno). The message then says UNAUTHORIZED or failed to fetch, and the image may be signed.", check: ["cosign verify ... <image>   # passes from your machine but not in the cluster: Kyverno's registry access"], fix: "Give Kyverno pull credentials for that registry (imageRegistryCredentials in the policy); not a weaker policy." }
      ],
      prevent: "Deploy only from the pipeline.", scenarios: ["unsigned-image"], level: "10" },
    { id: "missing-sbom", group: "CI/CD and supply chain", title: "Release gate: SBOM required but missing", tool: "policy gate",
      error: "policy: sbom: required, but the image has no CycloneDX attestation",
      meaning: "This repository's release gate requires a CycloneDX SBOM attached to the image as a signed attestation, and found none for the image's digest.",
      causes: [
        { why: "No SBOM is generated in the pipeline.", check: ["grep -rn 'syft\\|sbom' .github/workflows   # no SBOM step"], fix: "syft <image> -o cyclonedx-json=sbom.cdx.json in the release job, then attest it (below)." },
        { why: "The SBOM was generated but not attached, or attached with another predicate type (SPDX) or to another digest.", check: ["cosign tree <image>   # no attestations on this digest", "cosign verify-attestation --type cyclonedx --certificate-identity <workflow-ref> --certificate-oidc-issuer https://token.actions.githubusercontent.com <image>   # none of the attestations matched the predicate type: another type"], fix: "cosign attest --type cyclonedx --predicate sbom.cdx.json <image@digest>, in the job that pushes the image." }
      ],
      prevent: "SBOM and attestation as required CI steps.", scenarios: ["missing-sbom"], level: "05" },
    { id: "missing-provenance", group: "CI/CD and supply chain", title: "Build provenance attestation missing or not verified", tool: "cosign, gh attestation",
      error: "Error: none of the attestations matched the predicate type: https://slsa.dev/provenance/v1, found: https://cyclonedx.org/bom",
      meaning: "The deploy or release gate asked for SLSA build provenance for this image digest: a signed statement of which workflow, commit and runner built it. It found none for that digest, or none of that predicate type.",
      causes: [
        { why: "The build never attested provenance: no attestation step, or the job lacks the `id-token: write` and `attestations: write` permissions it needs.", check: ["grep -n -B3 -A6 'attest-build-provenance' .github/workflows/*.yml   # the step and the job's permissions", "gh attestation verify oci://<image>@<digest> --owner <org>   # passes once an attestation exists"], fix: "Attest in the job that pushes the image, with `subject-digest` set to the pushed digest, and grant `id-token: write` and `attestations: write`." },
        { why: "A different digest was verified than the one attested: the tag moved, or a multi-platform index was checked against a single-platform digest.", check: ["docker buildx imagetools inspect <image>:<tag>   # the index digest and each platform's digest"], fix: "Attest and verify the same digest, and deploy by that digest instead of the tag." },
        { why: "The build attests another predicate type, such as an SBOM, and the gate asks for provenance.", check: ["cosign tree <image>@<digest>   # the attestations attached and their types"], fix: "Produce the attestation the gate requires, or align the gate's `--type` with what the build attests." }
      ],
      prevent: "Attest provenance in the job that pushes, verify by digest before deploy, and fail the release when verification fails.", scenarios: ["unsigned-image"], level: "05" },
    { id: "tfstate-secrets", group: "Secrets", title: "Passwords in terraform.tfstate", tool: "gitleaks, Terraform",
      error: "RuleID:      generic-api-key\nFile:        terraform/terraform.tfstate",
      meaning: "gitleaks found a credential in terraform.tfstate. Terraform state stores every attribute of every resource in plain JSON, passwords and keys included, even values hidden as sensitive in plan output.",
      causes: [
        { why: "A local state file was committed, because there is no remote backend and no ignore rule.", check: ["git ls-files '*.tfstate*'   # state files tracked by git", "grep -c '\"password\"' terraform/terraform.tfstate   # counts matches without printing values"], fix: "Rotate the secrets it holds first. Move state to an encrypted, access-controlled backend (backend \"s3\" with encrypt = true and locking). git rm --cached the state file, add *.tfstate* to .gitignore, purge it from history." },
        { why: "State is remote, but a copy was pulled for debugging (terraform state pull) or a backup file was committed.", check: ["git log --stat --all -- '*.tfstate*'   # who added which file"], fix: "Rotate, remove and purge as above; never write state into the working tree." },
        { why: "The secret is in state by design: a password passed as a variable is stored there, whichever backend you use.", check: ["grep -n password terraform/*.tf   # a password argument set from a variable"], fix: "Let the service manage it (manage_master_user_password for RDS), or read it at run time from a secret store, so state never holds it." }
      ],
      prevent: "A remote backend from day one; managed passwords (manage_master_user_password) so state never holds them.", scenarios: ["tf-state"], level: "07" },
    { id: "imdsv1", group: "Infrastructure as code", title: "CKV_AWS_79: instance metadata service v1 enabled", tool: "checkov",
      error: "Check: CKV_AWS_79: \"Ensure Instance Metadata Service Version 1 is not enabled\"",
      meaning: "Checkov found an instance or launch template that allows IMDSv1: the instance metadata service answers a plain GET without a session token. Any bug that makes the app fetch a URL (SSRF) can then read the instance role's credentials from 169.254.169.254.",
      causes: [
        { why: "metadata_options sets http_tokens = \"optional\", or is missing and the AMI or account default allows v1.", check: ["checkov -d terraform   # CKV_AWS_79 on the resource", "aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,MetadataOptions.HttpTokens]'   # optional: v1 allowed"], fix: "metadata_options { http_tokens = \"required\" } on instances and launch templates. Fix the SSRF itself too: allowlist the hosts the app may fetch." },
        { why: "Old software on the instance still uses v1 (an old SDK or agent), so it was left on.", check: ["aws cloudwatch get-metric-statistics --namespace AWS/EC2 --metric-name MetadataNoToken --dimensions Name=InstanceId,Value=<id> --start-time <start> --end-time <end> --period 3600 --statistics Sum   # above 0: something still calls v1"], fix: "Update that software, then require tokens." }
      ],
      prevent: "Set the account default to IMDSv2 only.", scenarios: ["imdsv1"], level: "07" },
    { id: "branch-protection-off", group: "CI/CD and supply chain", title: "Commits reach main without review", tool: "GitHub, Scorecard",
      error: "| 0 / 10  | Branch-Protection      | branch protection not enabled on development/release branches |",
      meaning: "Scorecard could not find branch protection on the default or release branches, so commits can reach main without review or checks.",
      causes: [
        { why: "Branch protection was turned off or relaxed: no required reviews, admins exempt (enforce_admins false), or force pushes allowed.", check: ["gh api repos/<owner>/<repo>/branches/main/protection   # Branch not protected, or the weak settings", "git log --oneline origin/main   # commits that reached main without a pull request"], fix: "Revert unreviewed changes with git revert, keeping the record. Restore the policy: gh api -X PUT repos/<owner>/<repo>/branches/main/protection --input branch-protection.json, with enforce_admins true." },
        { why: "main is protected by a ruleset, not classic protection. The classic API then says Branch not protected, and Scorecard may score 0 when its token cannot read the rules.", check: ["gh api repos/<owner>/<repo>/rules/branches/main   # the ruleset rules that apply to main"], fix: "If the rules require reviews and block force pushes, nothing needs restoring; run Scorecard with a token that can read them." }
      ],
      prevent: "Keep the policy in code and alert on changes to it (audit log, rulesets).", scenarios: ["branch-protection"], level: "09" },
    { id: "dependabot-backlog", group: "Dependencies", title: "Dependabot pull requests pile up, or merge blindly", tool: "Dependabot, gh",
      error: "#101  Bump imgresize from 2.1.0 to 2.1.4\n#104  Bump plotkit from 1.6.0 to 2.0.0",
      meaning: "Dependabot opens one pull request per update. Left alone they pile up and security fixes wait; merged automatically without limits, majors and breaking changes reach main with nobody looking.",
      causes: [
        { why: "Nobody owns triage, so security fixes wait behind routine bumps.", check: ["gh pr list --author app/dependabot   # many open, some weeks old"], fix: "Merge security fixes first; group routine updates and schedule them." },
        { why: "An auto-merge workflow merges everything, majors included, sometimes before checks finish.", check: ["cat .github/workflows/dependabot-automerge.yml   # no update-type condition, or a direct merge without --auto"], fix: "Auto-merge only dependabot[bot], only patch and minor (dependabot/fetch-metadata update-type), with gh pr merge --auto so required checks gate it. Leave majors for a person." }
      ],
      prevent: "Group updates, schedule them, and protect main with required checks.", scenarios: ["dependabot"], level: "04" },
    { id: "vex-not-affected", group: "Containers", title: "A CVE that does not affect you blocks the release", tool: "trivy, OpenVEX",
      error: "│ libpractice-glyphs2 │ PRACTICE-2026-0140 │ HIGH │ affected │ 2.13.1-1 │  │",
      meaning: "The scanner matched a vulnerable package version in the image. It cannot tell whether your product ever runs the vulnerable code, so it reports affected and the gate fails.",
      causes: [
        { why: "The vulnerable code is in the package, but your product never runs it.", check: ["trivy image --severity HIGH,CRITICAL <image>   # the package and advisory", "Show that nothing in the product calls the vulnerable code   # the advisory's function is never reached"], fix: "Write an OpenVEX statement: status not_affected, a justification such as vulnerable_code_not_in_execute_path, and an impact_statement. Pass it to the scanner: trivy image --vex vex.openvex.json <image>." },
        { why: "The product does reach it, so it is affected.", check: ["Trace calls into the package   # the vulnerable function is used"], fix: "Upgrade or remove the package. A not_affected statement here would be false." }
      ],
      prevent: "Review VEX statements like code; revisit them when the product changes.", scenarios: ["vex"], level: "11" },
    { id: "tag-moved", group: "CI/CD and supply chain", title: "A tag was re-pushed and the cluster runs different code", tool: "Kyverno, registry",
      error: "verifyImages:\n  - imageReferences: [\"ghcr.io/fernleaf/*\"]\n    mutateDigest: false\n    verifyDigest: false",
      meaning: "This Kyverno verifyImages rule checks the signature but neither pins the Pod to the verified digest (mutateDigest: false) nor requires a digest (verifyDigest: false). The tag is checked once, and a later restart can pull whatever the tag points to by then.",
      causes: [
        { why: "A tag was re-pushed (a rebuild, or someone pushing over it), and Pods deployed by tag pulled the new image when they restarted.", check: ["kubectl get pods -o jsonpath='{.items[*].status.containerStatuses[*].imageID}'   # different digests for the same tag", "cosign triangulate <image>   # where its signature lives; compare digests with the one CI signed"], fix: "Deploy by digest or by an immutable per-commit tag. Keep Kyverno's verifyDigest and mutateDigest on (both default to true)." },
        { why: "The registry allows tags to be overwritten.", check: ["aws ecr describe-repositories --repository-names <repo> --query 'repositories[].imageTagMutability'   # MUTABLE"], fix: "Turn on tag immutability where the registry supports it (ECR IMMUTABLE)." }
      ],
      prevent: "Immutable tags where the registry supports them (ECR IMMUTABLE).", scenarios: ["tag-mutability"], level: "10" },
    { id: "filter-repo-fresh", group: "Git history", title: "git filter-repo: Refusing to destructively overwrite repo history", tool: "git filter-repo",
      error: "Aborting: Refusing to destructively overwrite repo history since\nthis does not look like a fresh clone.",
      meaning: "git filter-repo rewrites every commit and cannot be undone in place, so by default it only runs in a repository that looks freshly cloned. This one has local work or history of its own, so it stopped before changing anything.",
      causes: [
        { why: "You are in your working clone, with local branches, changes or reflog history.", check: ["git status   # changes or untracked files", "git reflog | head   # more than the single clone entry"], fix: "Work in a fresh mirror clone: git clone --mirror <url>, run filter-repo there, and keep the old clone as a backup." },
        { why: "It was a fresh clone, but something touched it afterwards (a fetch, a checkout of another branch).", check: ["git reflog | head   # entries after the clone"], fix: "Clone again, or add --force once you have a backup and are sure." }
      ],
      prevent: "Keep a backup clone before rewriting.", scenarios: ["aws-key", "dotenv", "k8s-secret"], level: "02" },
    { id: "origin-removed", group: "Git history", title: "'origin' does not appear to be a git repository (after filter-repo)", tool: "git push",
      error: "fatal: 'origin' does not appear to be a git repository",
      meaning: "git push was told to push to origin, and there is no remote with that name. git filter-repo removes origin on purpose after a rewrite, so you do not push rewritten history by accident.",
      causes: [
        { why: "filter-repo ran in this clone and removed origin.", check: ["git remote -v   # no origin listed"], fix: "Check the rewrite, then git remote add origin <url> and git push --force --all (and --tags). Tell collaborators to re-clone. If you removed a secret, rotate it first: forks, pull request refs and old clones still hold the commits." },
        { why: "The remote has another name, or this repository never had one.", check: ["git remote -v   # a remote under another name, or none, without a filter-repo run"], fix: "Push to that name, or add the remote." }
      ],
      prevent: "Coordinate rewrites; protect branches against force-push except for this.", scenarios: ["aws-key", "dotenv", "k8s-secret"], level: "02" },
    { id: "zap-headers", group: "Runtime and response", title: "ZAP: CSP / HSTS / X-Content-Type-Options header not set", tool: "ZAP baseline",
      error: "FAIL-NEW: Content Security Policy (CSP) Header Not Set [10038] x 4",
      meaning: "ZAP's baseline scan saw responses without a security header. FAIL-NEW means a rule set to FAIL in the rules file found new instances; [10038] is ZAP's rule ID (CSP header not set) and x 4 is the number of URLs.",
      causes: [
        { why: "The app or proxy does not send the header at all.", check: ["curl -sI https://<staging>/   # no Content-Security-Policy line"], fix: "Set the headers in the app (after_request) or at the ingress, once, for every response." },
        { why: "The headers are set, but only on some responses: not on redirects, error pages or static files served by another layer.", check: ["curl -sI https://<staging>/<a URL from the ZAP report>   # the header is missing on that URL only"], fix: "Set them at the layer every response passes through, such as the ingress or proxy." },
        { why: "HSTS is only checked on HTTPS, and ZAP scanned plain HTTP or another host than you tested.", check: ["Read the -t target in the ZAP command   # http://, or another host"], fix: "Scan the HTTPS URL users reach." }
      ],
      prevent: "Keep the ZAP rules file at FAIL for these IDs.", scenarios: ["dast-headers"], level: "12" },
    { id: "new-advisory", group: "Runtime and response", title: "New critical advisory for something already in production", tool: "grype, osv-scanner",
      error: "quickcache  3.4.0  3.4.1  python  PRACTICE-2026-0058  Critical",
      meaning: "Grype scanned the SBOM of something already in production and found an advisory published after the release. Columns: package, installed version, fixed-in version, type, advisory ID, severity.",
      causes: [
        { why: "Advisories are published after release; a build-time scan could not have known.", check: ["grype sbom:./sbom.cdx.json   # the package and its fixed-in version", "cosign verify-attestation --type cyclonedx ... <running image>   # the SBOM belongs to the image that is actually running"], fix: "Upgrade, release through the pipeline, and confirm the running image's digest changed." },
        { why: "The SBOM is from an older image than the one running, so the finding may already be fixed.", check: ["kubectl get pods -o jsonpath='{.items[*].status.containerStatuses[*].imageID}'   # compare with the SBOM's image digest"], fix: "Scan the SBOM attached to the running digest." }
      ],
      prevent: "Rescan SBOMs of running images daily.", scenarios: ["cve-in-prod"], level: "12" },
    { id: "key-used", group: "Runtime and response", title: "Leaked key already used by an attacker", tool: "aws, CloudTrail",
      error: "\"EventName\": \"CreateUser\", ... \"SourceIPAddress\": \"203.0.113.77\"",
      meaning: "CloudTrail shows the leaked access key making calls you did not make. CreateUser from an address you do not recognise is persistence: the attacker makes another way in before you rotate.",
      causes: [
        { why: "The key was found and used, and the attacker created persistence: users, keys, roles, policies, instances, often in regions you do not watch.", check: ["aws cloudtrail lookup-events --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=<key>   # what it did: management events, last 90 days, this region", "aws cloudtrail lookup-events --region <other-region> --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=<key>   # repeat for every region"], fix: "Deactivate the key. Remove what it created, in every region. Delete the backdoor user: delete its keys, detach its policies, then delete-user." },
        { why: "The key was used to get temporary credentials (GetSessionToken, AssumeRole). Those stay valid until they expire, even after the key is deactivated.", check: ["aws cloudtrail lookup-events --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=<key> | grep -E 'GetSessionToken|AssumeRole|GetFederationToken'   # sessions issued with the key"], fix: "On that user, deny actions to sessions issued before now (an aws:TokenIssueTime condition), and revoke active sessions on any role it assumed." }
      ],
      prevent: "No long-lived keys; GuardDuty; multi-region CloudTrail.", scenarios: ["leaked-token"], level: "13" },
    { id: "delete-conflict", group: "Runtime and response", title: "DeleteConflict: Cannot delete entity, must detach all policies first", tool: "aws iam",
      error: "An error occurred (DeleteConflict) when calling the DeleteUser operation: Cannot delete entity, must detach all policies first.",
      meaning: "The DeleteUser API refuses to delete an IAM user that still has anything attached, and names the first thing it found (here, policies). The console removes these for you; the API does not.",
      causes: [
        { why: "Managed or inline policies are still on the user.", check: ["aws iam list-attached-user-policies --user-name <user>   # managed policies", "aws iam list-user-policies --user-name <user>   # inline policies"], fix: "detach-user-policy for each managed policy, delete-user-policy for each inline one." },
        { why: "Access keys or group memberships remain (the message then says must delete access keys first, or must remove users from group first).", check: ["aws iam list-access-keys --user-name <user>", "aws iam list-groups-for-user --user-name <user>"], fix: "delete-access-key, remove-user-from-group." },
        { why: "Other credentials remain: a console password, MFA devices, signing certificates, SSH keys, service-specific credentials.", check: ["aws iam get-login-profile --user-name <user>   # NoSuchEntity: no console password", "aws iam list-mfa-devices --user-name <user>"], fix: "delete-login-profile, deactivate-mfa-device (and delete a virtual one), and so on, then delete-user." }
      ],
      prevent: "Prefer roles to users.", scenarios: ["leaked-token"], level: "13" }
  ],

  // [command, what it does, group, where: a scenario id, "any", or null for Lab]
  cheats: [
    ["gitleaks git -v", "Scan the whole git history for secrets, verbose", "gitleaks", "any"],
    ["gitleaks dir .", "Scan the working tree (no history)", "gitleaks", "any"],
    ["gitleaks git --pre-commit --staged", "What a pre-commit hook runs: only staged changes", "gitleaks", "hardcoded"],
    ["gitleaks git --redact -v", "Same, with secrets redacted in the output (for CI logs)", "gitleaks", "aws-key"],
    ["git filter-repo --path .env --invert-paths --force", "Remove a file from every commit", "git filter-repo", "dotenv"],
    ["git filter-repo --replace-text replace.txt --force", "Replace secret strings in every commit (lines: secret==>REMOVED)", "git filter-repo", "aws-key"],
    ["git remote add origin git@github.com:fernleaf/api.git", "Re-add origin, which filter-repo removes", "git filter-repo", "aws-key"],
    ["git push --force origin main", "Publish rewritten history (coordinate first)", "git filter-repo", "aws-key"],
    ["git log --diff-filter=D --oneline -- k8s/networkpolicy.yaml", "Find the commit that deleted a file", "git", "netpol"],
    ["git ls-remote https://github.com/actions/setup-python refs/tags/v6.3.0", "The commit SHA a tag points to, for pinning", "git", "unpinned-action"],
    ["gh api repos/fernleaf/api/branches/main/protection", "Read branch protection", "Pipeline", "branch-protection"],
    ["gh api -X PUT repos/fernleaf/api/branches/main/protection --input docs/branch-protection.json", "Apply branch protection from a reviewed file", "Pipeline", "branch-protection"],
    ["gh pr list", "Open pull requests (Dependabot's included)", "Pipeline", "dependabot"],
    ["gh pr merge 101 --squash", "Merge one pull request", "Pipeline", "dependabot"],
    ["git revert HEAD", "Undo a commit with a new one, keeping history", "git", "branch-protection"],
    ["trivy image --vex vex.openvex.json ghcr.io/fernleaf/api:1.0.0", "Scan, applying VEX statements", "trivy", "vex"],
    ["vexctl create --product pkg:oci/api --vuln PRACTICE-2026-0140 --status not_affected --justification vulnerable_code_not_in_execute_path", "Write an OpenVEX statement with vexctl", "trivy", null],
    ["git rm --cached terraform/terraform.tfstate", "Stop tracking a state file", "git", "tf-state"],
    ["osv-scanner scan source -r .", "Check lock files against OSV advisories", "OSV-Scanner", "vuln-dep"],
    ["pip-compile --upgrade-package imgresize requirements.in", "Upgrade one package in the lock", "Dependencies", "vuln-dep"],
    ["pip-compile --generate-hashes requirements.in", "A lock file with hashes", "Dependencies", "unpinned-deps"],
    ["pip index versions reportgen", "Versions the index offers", "Dependencies", "transitive"],
    ["trivy fs --scanners vuln,secret .", "Vulnerabilities and secrets in a folder", "trivy", "any"],
    ["trivy fs --scanners license .", "Licences of dependencies", "trivy", "license"],
    ["trivy image --severity HIGH,CRITICAL ghcr.io/fernleaf/api:1.0.0", "Scan an image for serious findings", "trivy", "any"],
    ["trivy image --pkg-types os ghcr.io/fernleaf/api:1.0.0", "Only OS packages", "trivy", "any"],
    ["trivy config terraform", "Misconfigurations in Terraform (what tfsec did; tfsec now lives on in Trivy)", "trivy", "public-bucket"],
    ["trivy config k8s", "Misconfigurations in Kubernetes manifests", "trivy", "privileged"],
    ["trivy sbom sbom.cdx.json", "Scan an SBOM instead of an image", "trivy", "cve-in-prod"],
    ["tfsec terraform", "The older standalone Terraform scanner (now part of Trivy)", "trivy", null],
    ["grype ghcr.io/fernleaf/api:1.0.0", "Scan an image with Grype", "Grype and Syft", "any"],
    ["grype sbom:./sbom.cdx.json", "Scan an SBOM", "Grype and Syft", "cve-in-prod"],
    ["syft ghcr.io/fernleaf/api:1.0.0 -o cyclonedx-json=sbom.cdx.json", "Generate a CycloneDX SBOM", "Grype and Syft", "any"],
    ["syft ghcr.io/fernleaf/api:1.0.0", "List packages in an image", "Grype and Syft", "any"],
    ["cosign generate-key-pair", "A key pair for key-based signing", "cosign", "any"],
    ["cosign sign --key cosign.key ghcr.io/fernleaf/api:1.0.0", "Sign with a key", "cosign", "any"],
    ["cosign verify --certificate-identity https://github.com/fernleaf/api/.github/workflows/ci.yml@refs/heads/main --certificate-oidc-issuer https://token.actions.githubusercontent.com ghcr.io/fernleaf/api:1.0.0", "Verify a keyless signature from a CI workflow", "cosign", "any"],
    ["cosign verify-attestation --type cyclonedx --certificate-identity https://github.com/fernleaf/api/.github/workflows/ci.yml@refs/heads/main --certificate-oidc-issuer https://token.actions.githubusercontent.com ghcr.io/fernleaf/api:1.0.0", "Verify the SBOM attestation", "cosign", "any"],
    ["cosign tree ghcr.io/fernleaf/api:1.0.0", "Signatures and attestations attached to an image", "cosign", "any"],
    ["semgrep scan --config p/python app/", "SAST with the Python ruleset", "Semgrep", "sqli"],
    ["semgrep scan --config auto --error app/", "Recommended rules; exit 1 on findings", "Semgrep", "sqli"],
    ["checkov -d terraform", "Scan a Terraform folder", "Checkov", "public-bucket"],
    ["checkov -d . --framework dockerfile", "Scan Dockerfiles only", "Checkov", "root"],
    ["kube-linter lint k8s/", "Lint Kubernetes manifests", "Kubernetes", "privileged"],
    ["conftest test k8s/", "Run OPA policies (policy/*.rego) against manifests", "Kubernetes", "netpol"],
    ["kubectl auth can-i get secrets --as=system:serviceaccount:shop:api -n shop", "Test what a ServiceAccount may do", "Kubernetes", "rbac"],
    ["kube-bench run --targets node", "Check a node against the CIS Kubernetes Benchmark", "Kubernetes", null],
    ["kubectl apply -f https://raw.githubusercontent.com/aquasecurity/kube-bench/main/job.yaml", "Run kube-bench as a Job on your cluster", "Kubernetes", null],
    ["zizmor .github/workflows/", "Audit GitHub Actions workflows", "Pipeline", "script-injection"],
    ["scorecard --repo=github.com/fernleaf/api", "OpenSSF Scorecard for a repository", "Pipeline", "scorecard"],
    ["gh run view 11840000212 --log", "Read a run's log", "Pipeline", "log-leak"],
    ["gh secret set PIP_TOKEN --body NEWVALUE", "Update a repository secret", "Pipeline", "log-leak"],
    ["zap-baseline.py -t https://staging.fernleaf.example -c .zap/rules.tsv", "Passive ZAP baseline scan with a rules file", "ZAP", "dast-headers"],
    ["docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t https://staging.example.com", "The same, with the official ZAP image, against a site you own", "ZAP", null],
    ["curl -sI https://staging.fernleaf.example/", "Response headers", "ZAP", "dast-headers"],
    ["docker history --no-trunc ghcr.io/fernleaf/api:1.0.0", "Every layer and the command that made it", "Images", "any"],
    ["docker buildx imagetools inspect python:3.12-slim", "A base image's digest, for pinning", "Images", "latest-tag"],
    ["aws iam update-access-key --user-name fernleaf-uploader --access-key-id AKIAPRACTICE7QK4WZ2N --status Inactive", "Deactivate an access key", "AWS response", "aws-key"],
    ["aws secretsmanager rotate-secret --secret-id prod/orders/db", "Rotate a secret", "AWS response", "dotenv"],
    ["aws cloudtrail lookup-events --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=AKIAPRACTICE3MNB5VXR", "What a key did", "AWS response", "leaked-token"],
    ["prowler aws --compliance cis_5.0_aws", "Check an account against the CIS AWS Foundations Benchmark", "AWS response", null]
  ]
};

// Troubleshoot groups, in order, built from the entries.
window.TRACK.doctorGroups = [...new Set(window.TRACK.doctor.map((d) => d.group))].map((g) => [g, window.TRACK.doctor.filter((d) => d.group === g).map((d) => d.id)]);

// What makes an entry "the answer" for pasted text (see fix-match.js). Only strong
// signals: exact codes or rule ids, distinctive phrases from the error line (a list
// means all of them), and patterns. Common words such as error, denied or access never count.
window.TRACK.doctorSignals = {
  "leaked-aws-key": { codes: ["aws-access-token"], phrases: ["aws access key found", ["gitleaks", "aws"]], patterns: ["\\b(akia|asia)[0-9a-z]{16}\\b"] },
  "env-committed": { phrases: ["new file: .env", "create mode 100644 .env", ".env file committed"] },
  "gh013": { codes: ["gh013", "gh009"], phrases: ["repository rule violations", "push cannot contain secrets"] },
  "secret-in-layer": { phrases: ["added by 'copy", "added by 'add", "(secrets) total unknown low", "secret found in an image layer"] },
  "critical-cve-fix": { phrases: ["osv url cvss ecosystem package version", "known vulnerabilities in", "known vulnerability in", "vulnerability with a fixed version"] },
  "transitive": { codes: ["resolutionimpossible"], phrases: ["could not find a version that matches", "these package versions have conflicting dependencies", "vulnerable transitive dependency"] },
  "cve-no-fix": { phrases: ["vulnerability with no fix", "no fix available", "osv url cvss ecosystem package version"], patterns: ["│\\s*--\\s*│\\s*requirements"] },
  "license": { phrases: ["license classification severity", "incompatible licenses", "forbidden licence", "forbidden license"], patterns: ["│\\s*forbidden\\s*│"] },
  "dependency-review-unsupported": { phrases: ["dependency review is not supported on this repository"] },
  "malicious-package": { codes: ["typosquat", "typosquatted"], phrases: ["malicious code in"], patterns: ["\\bmal-\\d{4}-\\d+"] },
  "unpinned-dependency": { codes: ["pipcommand"], phrases: ["all requirements must have their versions pinned", "are not pinned to a version", "dependencies not pinned"] },
  "sast-sql": { codes: ["formatted-sql-query", "b608", "hardcoded_sql_expressions", "sqlalchemy-execute-raw-query"], phrases: ["detected possible formatted sql query", "possible sql injection vector"] },
  "sast-xss": { codes: ["directly-returned-format-string", "reflected-xss"], phrases: ["directly returning a formatted string"] },
  "code-scanning-disabled": { phrases: ["advanced security must be enabled for this repository", "code scanning is not enabled for this repository"] },
  "false-positive": { phrases: ["false positive", "false positives"] },
  "run-as-root": { phrases: ["image will run as root"] },
  "non-numeric-user": { phrases: ["image has non-numeric user", "cannot verify user is non-root"] },
  "base-cves": { phrases: ["installed version fixed version", "total unknown low medium high critical", "total high critical"] },
  "wheel-build": { phrases: ["failed to build installable wheels", "failed building wheel for", "could not build wheels for"] },
  "public-bucket": { codes: ["ckv_aws_20", "ckv_aws_57"], phrases: ["acl defined which allows public read access", "acl defined which allows public write access"] },
  "open-ssh": { codes: ["ckv_aws_24"], phrases: ["allow ingress from 0.0.0.0:0 to port 22"] },
  "unencrypted-storage": { codes: ["ckv_aws_3", "ckv_aws_16", "ckv_aws_19"], phrases: ["data stored in the ebs is securely encrypted", "data stored in rds is securely encrypted", "data stored in the s3 bucket is securely encrypted at rest", "s3 bucket has server-side-encryption enabled"] },
  "iam-wildcard": { codes: ["ckv_aws_62"], phrases: ["administrative privileges are not created"] },
  "privileged-pod": { codes: ["privileged-container", "docker-sock"], phrases: ["do not run your container as privileged"] },
  "pod-security": { phrases: ["violates podsecurity", "would violate podsecurity"] },
  "no-netpol": { phrases: ["has no default-deny networkpolicy"] },
  "cluster-admin": { codes: ["cluster-admin-role-binding"], phrases: ["cluster-admin role is bound"] },
  "secret-in-git-k8s": { phrases: ["is committed to git; create it from the secret store", "kubernetes secret committed to git"] },
  "unpinned-action": { codes: ["unpinned-uses", "githubaction"], phrases: ["unpinned action reference"] },
  "unresolvable-sha": { phrases: ["unable to resolve action"] },
  "template-injection": { codes: ["template-injection"], phrases: ["code injection via template expansion"] },
  "excessive-permissions": { codes: ["excessive-permissions", "token-permissions"], phrases: ["overly broad permissions"] },
  "ghcr-denied": { codes: ["write_package"], phrases: ["installation not allowed to write organization package"] },
  "resource-not-accessible": { phrases: ["resource not accessible by integration"] },
  "oidc-id-token": { codes: ["actions_id_token_request_url"], phrases: ["did you mean to set the id-token permission", "could not load credentials from any providers"] },
  "oidc-assume-role": { phrases: ["not authorized to perform sts:assumerolewithwebidentity", "could not assume role with oidc", "no openidconnect provider found"] },
  "secret-in-logs": { phrases: ["secret appears in ci logs", "secret in ci logs", "secret in the logs"], patterns: ["echo\\s+\"?\\$\\{?[a-z_]{0,40}(token|secret|password|key)[a-z_]{0,40}\\}?\"?\\s*\\|\\s*(base64|rev|xxd)"] },
  "pr-target": { codes: ["dangerous-workflow", "dangerous-triggers", "pull_request_target"] },
  "trivy-ratelimit": { codes: ["trivy-db"], phrases: ["failed to download vulnerability db"] },
  "skip-db-update": { phrases: ["skip-db-update cannot be specified on the first run"] },
  "dockerhub-ratelimit": { phrases: ["you have reached your pull rate limit", "docker.com/increase-rate-limit"] },
  "pip-401": { phrases: ["401 client error: unauthorized for url", "http error 401 while getting"] },
  "no-signatures": { phrases: ["no signatures found", "no matching signatures"] },
  "cosign-identity": { phrases: ["none of the expected identities matched", "what was in the certificate"] },
  "kyverno-denied": { phrases: ["failed to verify image"] },
  "missing-sbom": { phrases: ["no cyclonedx attestation", "sbom required but missing"], patterns: ["none of the attestations matched the predicate type(?!:?\\s*(?:https?://slsa\\.dev/provenance|slsaprovenance)):?\\s*\\S"] },
  "missing-provenance": { codes: ["attest-build-provenance"], phrases: [["gh attestation verify", "failed"], "no provenance attestation"], patterns: ["none of the attestations matched the predicate type:?\\s*(?:https?://slsa\\.dev/provenance|slsaprovenance)"] },
  "tfstate-secrets": { phrases: [["tfstate", "generic-api-key"], ["tfstate", "ruleid"], ["tfstate", "password"], ["tfstate", "passwords"], ["tfstate", "secrets"]] },
  "imdsv1": { codes: ["ckv_aws_79"], phrases: ["instance metadata service version 1"] },
  "branch-protection-off": { codes: ["branch-protection"], phrases: ["branch protection not enabled"] },
  "dependabot-backlog": { phrases: ["dependabot pull requests"], patterns: ["\\bbump [a-z0-9_.@/\\-]+ from v?\\d[^ ]* to v?\\d"] },
  "vex-not-affected": { codes: ["not_affected", "openvex", "vex"] },
  "tag-moved": { phrases: ["mutatedigest: false", "verifydigest: false"] },
  "filter-repo-fresh": { phrases: ["refusing to destructively overwrite repo history", "does not look like a fresh clone"] },
  "origin-removed": { phrases: ["'origin' does not appear to be a git repository", "no configured push destination"] },
  "zap-headers": { phrases: ["content security policy (csp) header not set", "strict-transport-security header not set", "x-content-type-options header missing", "missing anti-clickjacking header"] },
  "new-advisory": { phrases: ["name installed fixed-in type vulnerability severity"] },
  "key-used": { codes: ["awscompromisedkeyquarantinev2"], phrases: [["eventname", "sourceipaddress"], "leaked key already used"] },
  "delete-conflict": { codes: ["deleteconflict"], phrases: ["must detach all policies first"] }
};
