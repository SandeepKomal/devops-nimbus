# DevOps Nimbus

**Zero to on-call.** Ten free, hands-on tracks that take you from your first Linux command to the engineer people page at 3 a.m., by learning each tool step by step and fixing real incidents in browser simulators.

[![Learning site](https://img.shields.io/badge/learn-DevOps%20Nimbus-1d1d1f)](https://sandeepkomal.github.io/devops-nimbus/)
[![CI](https://github.com/SandeepKomal/devops-nimbus/actions/workflows/ci.yml/badge.svg)](https://github.com/SandeepKomal/devops-nimbus/actions/workflows/ci.yml)
[![Pages](https://github.com/SandeepKomal/devops-nimbus/actions/workflows/pages.yml/badge.svg)](https://github.com/SandeepKomal/devops-nimbus/actions/workflows/pages.yml)
[![01 Linux](https://img.shields.io/badge/01-Linux-8a5a00?logo=linux&logoColor=white)](https://sandeepkomal.github.io/Linux/)
[![02 Bash](https://img.shields.io/badge/02-Bash-2f7d0f?logo=gnubash&logoColor=white)](https://sandeepkomal.github.io/Shell/)
[![03 Python](https://img.shields.io/badge/03-Python-4b47d6?logo=python&logoColor=white)](https://sandeepkomal.github.io/python_scripts/)
[![04 Docker](https://img.shields.io/badge/04-Docker-00708a?logo=docker&logoColor=white)](https://sandeepkomal.github.io/Docker/)
[![05 Kubernetes](https://img.shields.io/badge/05-Kubernetes-0066cc?logo=kubernetes&logoColor=white)](https://sandeepkomal.github.io/kubernetes-k8s/)
[![06 Ansible](https://img.shields.io/badge/06-Ansible-c4263f?logo=ansible&logoColor=white)](https://sandeepkomal.github.io/Ansible/)
[![07 Terraform](https://img.shields.io/badge/07-Terraform-6c3fd8?logo=terraform&logoColor=white)](https://sandeepkomal.github.io/Terraform-HashiCorp/)
[![08 AWS](https://img.shields.io/badge/08-AWS-b35900)](https://sandeepkomal.github.io/AWS/)
[![09 GitHub Actions](https://img.shields.io/badge/09-GitHub%20Actions-b0287a?logo=githubactions&logoColor=white)](https://sandeepkomal.github.io/GitHub-Actions/)
[![10 DevSecOps](https://img.shields.io/badge/10-DevSecOps-007a55?logo=owasp&logoColor=white)](https://sandeepkomal.github.io/DevSecOps/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![No trackers](https://img.shields.io/badge/site-no%20trackers%20%C2%B7%20no%20cookies-2ea44f)
[![Contributions welcome](https://img.shields.io/badge/contributions-welcome-brightgreen)](https://github.com/SandeepKomal/devops-nimbus/issues)
![Last commit](https://img.shields.io/github/last-commit/SandeepKomal/devops-nimbus)
[![GitHub stars](https://img.shields.io/github/stars/SandeepKomal/devops-nimbus?style=social)](https://github.com/SandeepKomal/devops-nimbus/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/SandeepKomal/devops-nimbus?style=social)](https://github.com/SandeepKomal/devops-nimbus/network/members)
[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/SandeepKomal/devops-nimbus)

**Start here:** https://sandeepkomal.github.io/devops-nimbus/

## Contents

- [Learn it in your browser](#learn-it-in-your-browser)
- [What's in this repository](#whats-in-this-repository)
- [Quick start](#quick-start)
- [Repository layout](#repository-layout)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [Security](#security)
- [Privacy and cost](#privacy-and-cost)
- [License and trademarks](#license-and-trademarks)
- [Author and contributors](#author-and-contributors)

## Learn it in your browser

| # | Track | Site | Source |
| --- | --- | --- | --- |
| 01 | Linux | [Linux](https://sandeepkomal.github.io/Linux/) | [SandeepKomal/Linux](https://github.com/SandeepKomal/Linux) |
| 02 | Bash | [Bash and shell](https://sandeepkomal.github.io/Shell/) | [SandeepKomal/Shell](https://github.com/SandeepKomal/Shell) |
| 03 | Python | [Python for DevOps](https://sandeepkomal.github.io/python_scripts/) | [SandeepKomal/python_scripts](https://github.com/SandeepKomal/python_scripts) |
| 04 | Docker | [Docker](https://sandeepkomal.github.io/Docker/) | [SandeepKomal/Docker](https://github.com/SandeepKomal/Docker) |
| 05 | Kubernetes | [Kubernetes](https://sandeepkomal.github.io/kubernetes-k8s/) | [SandeepKomal/kubernetes-k8s](https://github.com/SandeepKomal/kubernetes-k8s) |
| 06 | Ansible | [Ansible](https://sandeepkomal.github.io/Ansible/) | [SandeepKomal/Ansible](https://github.com/SandeepKomal/Ansible) |
| 07 | Terraform | [Terraform](https://sandeepkomal.github.io/Terraform-HashiCorp/) | [SandeepKomal/Terraform-HashiCorp](https://github.com/SandeepKomal/Terraform-HashiCorp) |
| 08 | AWS | [AWS](https://sandeepkomal.github.io/AWS/) | [SandeepKomal/AWS](https://github.com/SandeepKomal/AWS) |
| 09 | GitHub Actions | [GitHub Actions](https://sandeepkomal.github.io/GitHub-Actions/) | [SandeepKomal/GitHub-Actions](https://github.com/SandeepKomal/GitHub-Actions) |
| 10 | DevSecOps | [DevSecOps](https://sandeepkomal.github.io/DevSecOps/) | [SandeepKomal/DevSecOps](https://github.com/SandeepKomal/DevSecOps) |

Every track has a learning path, a simulator full of real incidents, a quiz, an X-ray for config files, a troubleshooting reference, a cheat sheet and an interactive "how it works" page. Progress, a score, a skill radar and learning uptime stay in the visitor's own browser.

- Each track's scoreboard also counts on-call shifts, and **Download my progress** and **Load my progress** move it to another device.

## What's in this repository

`site/` is the hub page, published by `.github/workflows/pages.yml`. `node tests/check_hub.js` checks the page's security policy, links and totals.

## Quick start

```bash
git clone https://github.com/SandeepKomal/devops-nimbus.git
cd devops-nimbus
node tests/check_hub.js
```

Then open `site/index.html` in a browser.

## Repository layout

| Path | What it holds |
|---|---|
| `site/` | The hub page, its styles and the track logos |
| `tests/check_hub.js` | Checks the page's security policy, links and totals |
| `.github/workflows/ci.yml` | Runs the hub checks on pushes and pull requests |
| `.github/workflows/pages.yml` | Publishes `site/` to GitHub Pages |

## Troubleshooting

Every track has its own Troubleshoot tab and a page with every error on it; the hub links to each one. For a problem with the hub itself, open an [issue](https://github.com/SandeepKomal/devops-nimbus/issues).

## Contributing

Contributions are welcome: open an [issue](https://github.com/SandeepKomal/devops-nimbus/issues) or a pull request. Run `node tests/check_hub.js` before you open one; CI runs the same check.

## Security

To report a vulnerability, do not post exploit details in a public issue; contact the repository owner privately through GitHub. CI checks that the page keeps a strict Content Security Policy, has no inline code or styles and loads nothing from other sites. See [SECURITY.md](SECURITY.md).

## Privacy and cost

Everything runs in the visitor's browser. There are no accounts, cookies, trackers or databases, and nothing is loaded from other sites. The sites are static files on GitHub Pages. See [PRIVACY.md](PRIVACY.md) for the full privacy policy.

## License and trademarks

MIT, see [LICENSE](LICENSE). Product names are trademarks of their respective owners; the full list is in the site footer. DevOps Nimbus is independent and not affiliated with or endorsed by any of them.

## Author and contributors

**Sandeep Komal** · [github.com/SandeepKomal](https://github.com/SandeepKomal)

Built and maintained with [DevopsNimbus](https://github.com/DevopsNimbus). See everyone who has contributed in the [contributors graph](https://github.com/SandeepKomal/devops-nimbus/graphs/contributors).

If this helped you, a ⭐ on the repository helps others find it.
