// Errors as people paste them into Troubleshoot, for tests/check_search.js.
// onTopic: Ansible output with log prefixes, other host names, paths and
// values than the entries' own examples; `id` is the entry that must come
// first, or null when no entry fits. offTopic: other tools' errors, including
// near misses that share words with entries; none may be shown as a match.
"use strict";

const onTopic = [
  { id: "unreachable-publickey", q: String.raw`TASK [Gathering Facts] *********************************************************
fatal: [app-prod-3.example.internal]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: deploy@192.0.2.40: Permission denied (publickey,password).", "unreachable": true}

PLAY RECAP *********************************************************************
app-prod-3.example.internal : ok=0    changed=0    unreachable=1    failed=0` },
  { id: "unreachable-timeout", q: String.raw`2026-10-30 14:02:11,512 p=48211 u=ci n=ansible | fatal: [cache-7]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: ssh: connect to host 198.51.100.7 port 2222: Connection timed out", "unreachable": true}` },
  { id: "host-key-changed", q: String.raw`fatal: [build-agent]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\r\n@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @\r\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\r\nIT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!\r\nOffending ECDSA key in /home/ci/.ssh/known_hosts:12\r\nHost key verification failed.", "unreachable": true}` },
  { id: "host-key-verification-failed", q: String.raw`The authenticity of host '203.0.113.9 (203.0.113.9)' can't be established.
ED25519 key fingerprint is SHA256:Zx3example0fingerprint.
fatal: [worker-9]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: Host key verification failed.", "unreachable": true}` },
  { id: "could-not-resolve-hostname", q: String.raw`fatal: [db-replica-b]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: ssh: Could not resolve hostname db-replica-b.internal: Temporary failure in name resolution", "unreachable": true}` },
  { id: "missing-sudo-password", q: String.raw`TASK [common : Install base packages] ******
fatal: [lab-vm]: FAILED! => {"msg": "Missing sudo password"}

PLAY RECAP ******
lab-vm                     : ok=1    changed=0    unreachable=0    failed=1` },
  { id: "incorrect-sudo-password", q: String.raw`Oct 30 09:14:02 runner-2 ansible: fatal: [10.20.0.5]: FAILED! => {"msg": "Incorrect sudo password"}` },
  { id: "unprivileged-become", q: String.raw`fatal: [pg-1]: FAILED! => {"msg": "Failed to set permissions on the temporary files Ansible needs to create when becoming an unprivileged user (rc: 1, err: chown: changing ownership of '/var/tmp/ansible-tmp-1698765432.12-4242/': Operation not permitted\n}). For information on working around this, see https://docs.ansible.com/ansible-core/2.17/playbook_guide/playbooks_privilege_escalation.html#risks-of-becoming-an-unprivileged-user"}` },
  { id: "sudo-parse-error", q: String.raw`fatal: [bastion-1]: FAILED! => {"changed": false, "module_stderr": "sudo: parse error in /etc/sudoers.d/90-deploy near line 3\nsudo: no valid sudoers sources found, quitting\nsudo: unable to initialize policy plugin\n", "module_stdout": "", "msg": "MODULE FAILURE\nSee stdout/stderr for the exact error", "rc": 1}` },
  { id: "no-hosts-matched", q: String.raw`$ ansible-playbook -i inventories/prod site.yml
[WARNING]: Could not match supplied host pattern, ignoring: app_servers

PLAY [Deploy app] **************************************************************
skipping: no hosts matched

PLAY RECAP *********************************************************************` },
  { id: "limit-no-hosts", q: String.raw`$ ansible-playbook site.yml --limit webserver01
[WARNING]: Could not match supplied host pattern, ignoring: webserver01
ERROR! Specified inventory, host pattern and/or --limit leaves us with no hosts to target.` },
  { id: "inventory-not-parsed", q: String.raw`[WARNING]: Unable to parse /srv/ansible/inventories/staging/hosts.yaml as an inventory source
[WARNING]: No inventory was parsed, only implicit localhost is available
[WARNING]: provided hosts list is empty, only localhost is available. Note that the implicit localhost does not match 'all'` },
  { id: "tags-skipped-task", q: "my task \"Create database user\" is skipped when I run ansible-playbook site.yml --tags app, it doesn't appear in the output" },
  { id: "yaml-mapping-values", q: String.raw`ERROR! We were unable to read either as JSON nor YAML, these are the errors we got from each:
JSON: Expecting value: line 1 column 1 (char 0)

Syntax Error while loading YAML.
  mapping values are not allowed in this context

The error appears to be in '/home/ci/repo/playbooks/web.yml': line 7, column 14, but may
be elsewhere in the file depending on the exact syntax problem.

The offending line appears to be:

  - name: Install nginx
    apt: name=nginx state: present
             ^ here` },
  { id: "yaml-unhashable-key", q: String.raw`ERROR! Syntax Error while loading YAML.
  found unacceptable key (unhashable type: 'AnsibleMapping')

The error appears to be in '/opt/play/vars/main.yml': line 2, column 3, but may
be elsewhere in the file depending on the exact syntax problem.

  {{ app_name }}: enabled
  ^ here` },
  { id: "yaml-expected-key", q: String.raw`ERROR! Syntax Error while loading YAML.
  did not find expected key

The error appears to be in '/work/roles/web/tasks/main.yml': line 12, column 5, but may
be elsewhere in the file depending on the exact syntax problem.` },
  { id: "yaml-tab", q: String.raw`Syntax Error while loading YAML.
  found character that cannot start any token

The error appears to be in '/home/ops/site.yml': line 4, column 1, but may
be elsewhere in the file depending on the exact syntax problem.

	become: true
^ here
There appears to be a tab character at the start of the line.` },
  { id: "not-valid-attribute", q: String.raw`ERROR! 'notifiy' is not a valid attribute for a Task

The error appears to be in '/srv/roles/nginx/tasks/main.yml': line 3, column 3, but may
be elsewhere in the file depending on the exact syntax problem.` },
  { id: "conflicting-action", q: String.raw`ERROR! conflicting action statements: copy, template

The error appears to be in '/home/dev/deploy.yml': line 22, column 7, but may
be elsewhere in the file depending on the exact syntax problem.` },
  { id: "no-module-detected", q: String.raw`ERROR! no module/action detected in task.

The error appears to be in '/ci/build/playbooks/db.yml': line 15, column 7, but may
be elsewhere in the file depending on the exact syntax problem.

The offending line appears to be:

    - name: Create the schema
      ^ here` },
  { id: "couldnt-resolve-module", q: String.raw`ERROR! couldn't resolve module/action 'community.docker.docker_compose_v2'. This often indicates a misspelling, missing collection, or incorrect module path.

The error appears to be in '/app/deploy/compose.yml': line 9, column 7, but may
be elsewhere in the file depending on the exact syntax problem.` },
  { id: "unsupported-parameters", q: String.raw`fatal: [node-a]: FAILED! => {"changed": false, "msg": "Unsupported parameters for (ansible.legacy.copy) module: src_dir. Supported parameters include: _original_basename, attributes, backup, checksum, content, dest, directory_mode, follow, force, group, mode, owner, remote_src, src, validate."}` },
  { id: "module-failure-python", q: String.raw`fatal: [minimal-01]: FAILED! => {"ansible_facts": {}, "changed": false, "failed_modules": {"ansible.legacy.setup": {"failed": true, "module_stderr": "Shared connection to 192.0.2.77 closed.\r\n", "module_stdout": "/bin/sh: 1: /usr/bin/python: not found\r\n", "msg": "The module failed to execute correctly, you probably need to set the interpreter.\nSee stdout/stderr for the exact error", "rc": 127}}, "msg": "The following modules failed to execute: ansible.legacy.setup\n"}` },
  { id: "no-package-matching", q: String.raw`fatal: [deb-12]: FAILED! => {"changed": false, "msg": "No package matching 'httpd' is available"}` },
  { id: "apt-lock", q: String.raw`fatal: [ubuntu-22]: FAILED! => {"changed": false, "msg": "Failed to lock apt for exclusive operation: Failed to lock directory /var/lib/apt/lists/: E:Could not get lock /var/lib/apt/lists/lock. It is held by process 1873 (apt-get)"}` },
  { id: "service-not-found", q: String.raw`fatal: [rhel-8]: FAILED! => {"changed": false, "msg": "Could not find the requested service nginx: host"}` },
  { id: "service-start-failed", q: String.raw`fatal: [api-2]: FAILED! => {"changed": false, "msg": "Unable to start service gunicorn: Job for gunicorn.service failed because the control process exited with error code.\nSee \"systemctl status gunicorn.service\" and \"journalctl -xeu gunicorn.service\" for details.\n"}` },
  { id: "health-check-failed", q: String.raw`TASK [Wait for the app to answer] *****
FAILED - RETRYING: [web-3]: Wait for the app to answer (5 retries left).
fatal: [web-3]: FAILED! => {"attempts": 5, "changed": false, "connection": "close", "msg": "Status code was 502 and not [200]: HTTP Error 502: Bad Gateway", "redirected": false, "status": 502, "url": "http://127.0.0.1:9000/health"}` },
  { id: "errno-2", q: String.raw`fatal: [job-runner]: FAILED! => {"changed": false, "cmd": "pg_dump -Fc app", "msg": "[Errno 2] No such file or directory: b'pg_dump'", "rc": 2, "stderr": "", "stdout": ""}` },
  { id: "destination-not-writable", q: String.raw`fatal: [edge-proxy]: FAILED! => {"changed": false, "checksum": "8a2f0c1e", "msg": "Destination directory /etc/haproxy/conf.d does not exist"}` },
  { id: "non-zero-return-code", q: String.raw`fatal: [build-1]: FAILED! => {"changed": true, "cmd": "make install", "delta": "0:00:01.204", "end": "2026-10-30 09:12:44.101", "msg": "non-zero return code", "rc": 2, "start": "2026-10-30 09:12:42.897", "stderr": "make: *** No rule to make target 'install'.  Stop.", "stderr_lines": ["make: *** No rule to make target 'install'.  Stop."], "stdout": ""}` },
  { id: "undefined-variable", q: String.raw`fatal: [svc-01]: FAILED! => {"msg": "The task includes an option with an undefined variable. The error was: 'db_password' is undefined. 'db_password' is undefined\n\nThe error appears to be in '/repo/roles/app/tasks/main.yml': line 18, column 3, but may\nbe elsewhere in the file depending on the exact syntax problem."}` },
  { id: "undefined-variable", q: String.raw`[ERROR]: Task failed: Finalization of task args for 'ansible.builtin.template' failed: Error while resolving value for 'dest': 'app_root' is undefined` },
  { id: "dict-no-attribute", q: String.raw`fatal: [web-7]: FAILED! => {"msg": "The task includes an option with an undefined variable. The error was: 'dict object' has no attribute 'results'. 'dict object' has no attribute 'results'\n\nThe error appears to be in '/srv/play.yml': line 40, column 7"}` },
  { id: "hostvars-no-attribute", q: String.raw`fatal: [haproxy-1]: FAILED! => {"changed": false, "msg": "AnsibleUndefinedVariable: 'ansible.vars.hostvars.HostVarsVars object' has no attribute 'ansible_eth0'"}` },
  { id: "invalid-loop-data", q: String.raw`fatal: [localhost]: FAILED! => {"msg": "Invalid data passed to 'loop', it requires a list, got this instead: {'nginx': '1.24', 'redis': '7.2'}. Hint: If you passed a list/dict of just one element, try adding wantlist=True to your lookup invocation or use q/query instead of lookup."}` },
  { id: "conditional-failed", q: String.raw`fatal: [win-1]: FAILED! => {"msg": "The conditional check 'result.rc == 0' failed. The error was: error while evaluating conditional (result.rc == 0): 'result' is undefined"}` },
  { id: "when-always-true", q: "my task has when: enable_metrics and I run with -e enable_metrics=false but the task still runs every time" },
  { id: "wrong-variable-value", q: "app_port has the wrong value on some hosts: group_vars/all.yml says 8080 but ansible-inventory --host shows 80" },
  { id: "template-literal-braces", q: "after the copy task the file /etc/myapp/settings.ini on the server still has literal {{ db_host }} instead of the value" },
  { id: "handler-not-found", q: String.raw`ERROR! The requested handler 'Restart Nginx' was not found in either the main handlers list nor in the listening handlers list` },
  { id: "handler-did-not-run", q: "changed the template but the handler never ran, nginx still has the old config" },
  { id: "always-changed", q: "my shell task shows changed on every run even though nothing changes, how do I make it idempotent" },
  { id: "check-mode-skipped", q: String.raw`TASK [Get current version] *****
skipping: [db-2]
(I ran ansible-playbook site.yml --check and the command task was skipped)` },
  { id: "no-vault-secrets", q: String.raw`$ ansible-playbook -i inventories/prod deploy.yml
ERROR! Attempting to decrypt but no vault secrets found` },
  { id: "decryption-failed", q: String.raw`ERROR! Decryption failed (no vault secrets were found that could decrypt) on /builds/infra/group_vars/prod/vault.yml for /builds/infra/group_vars/prod/vault.yml` },
  { id: "not-vault-encrypted", q: String.raw`$ ansible-vault decrypt secrets.yml
ERROR! input is not vault encrypted data. secrets.yml is not a vault encrypted file for secrets.yml` },
  { id: "secret-in-output", q: "the database password is printed in the CI log when the task runs, how do I hide it" },
  { id: "role-not-found", q: String.raw`ERROR! the role 'geerlingguy.docker' was not found in /builds/infra/playbooks/roles:/root/.ansible/roles:/usr/share/ansible/roles:/etc/ansible/roles:/builds/infra/playbooks

The error appears to be in '/builds/infra/playbooks/docker.yml': line 5, column 7, but may
be elsewhere in the file depending on the exact syntax problem.` },
  { id: "include-removed", q: String.raw`2026-10-31 08:00:01 ERROR! [DEPRECATED]: ansible.legacy.include has been removed. Use include_tasks or import_tasks instead. This feature was removed from ansible-core in a release after 2023-05-16. Please update your playbooks.` },
  { id: "galaxy-dependencies", q: String.raw`Starting galaxy collection install process
Process install dependency map
ERROR! Failed to resolve the requested dependencies map. Could not satisfy the following requirements:
* ansible.posix:>=9.0.0 (direct request)` },
  { id: "slow-run", q: "our ansible playbook takes 40 minutes on 300 hosts, how do I make it faster" },
  { id: "worker-dead", q: String.raw`ERROR! A worker was found in a dead state` },
  { id: "broken-pipe", q: String.raw`fatal: [batch-4]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: mux_client_request_session: read from master failed: Broken pipe", "unreachable": true}` },
  { id: "all-hosts-down", q: String.raw`TASK [Restart app] *****
fatal: [app-1]: FAILED! => {"changed": false, "msg": "Unable to restart service app: ..."}
fatal: [app-2]: FAILED! => {"changed": false, "msg": "..."}
fatal: [app-3]: FAILED! => {"changed": false, "msg": "..."}

NO MORE HOSTS LEFT *************************************************************` },

  // Common errors the reference did not cover before.
  { id: "unreachable-refused", q: String.raw`fatal: [vm-3]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: ssh: connect to host 192.168.56.13 port 22: Connection refused", "unreachable": true}` },
  { id: "become-timeout", q: String.raw`fatal: [db-9]: FAILED! => {"msg": "Timeout (12s) waiting for privilege escalation prompt: "}` },
  { id: "sshpass-missing", q: String.raw`fatal: [pi-1]: FAILED! => {"msg": "to use the 'ssh' connection type with passwords or pkcs11_provider, you must install the sshpass program"}` },
  { id: "missing-python-library", q: String.raw`fatal: [docker-host]: FAILED! => {"changed": false, "msg": "Failed to import the required Python library (Docker SDK for Python: docker above 5.0.0 (Python >= 3.6) or docker before 5.0.0 (Python 2.7)) on docker-host's Python /usr/bin/python3. Please read the module documentation and install it in the appropriate location. If the required library is installed, but Ansible is using the wrong Python interpreter, please consult the documentation on ansible_python_interpreter"}` },
  { id: "missing-python-library", q: String.raw`fatal: [pg-2]: FAILED! => {"changed": false, "msg": "Failed to import the required Python library (psycopg2) on pg-2's Python /usr/bin/python3. Please read the module documentation and install it in the appropriate location."}` },
  { id: "interpreter-discovery-warning", q: String.raw`[WARNING]: Platform linux on host web-01 is using the discovered Python interpreter at /usr/bin/python3.12, but future installation of another Python interpreter could change the meaning of that path. See https://docs.ansible.com/ansible-core/2.18/reference_appendices/interpreter_discovery.html for more information.` },
  { id: "could-not-find-or-access", q: String.raw`fatal: [web-2]: FAILED! => {"changed": false, "msg": "Could not find or access 'nginx.conf.j2'\nSearched in:\n\t/home/ops/site/roles/web/templates/nginx.conf.j2\n\t/home/ops/site/roles/web/nginx.conf.j2\n\t/home/ops/site/templates/nginx.conf.j2\n on the Ansible Controller.\nIf you are using a module and expect the file to exist on the remote, see the remote_src option"}` },
  { id: "lookup-file-not-found", q: String.raw`fatal: [localhost]: FAILED! => {"msg": "An unhandled exception occurred while running the lookup plugin 'file'. Error was a <class 'ansible.errors.AnsibleError'>, original message: could not locate file in lookup: files/id_ed25519.pub. could not locate file in lookup: files/id_ed25519.pub"}` },
  { id: "template-error", q: String.raw`fatal: [web-1]: FAILED! => {"msg": "template error while templating string: no filter named 'to_nice_yml'. String: {{ app_config | to_nice_yml }}"}` },
  { id: "hosts-required", q: String.raw`$ ansible-playbook roles/web/tasks/main.yml
ERROR! the field 'hosts' is required but was not set` },
  { id: "wait-for-timeout", q: String.raw`fatal: [app-5]: FAILED! => {"changed": false, "elapsed": 300, "msg": "Timeout when waiting for 127.0.0.1:8080"}` },
  { id: "async-timeout", q: String.raw`fatal: [db-1]: FAILED! => {"changed": false, "msg": "async task did not complete within the requested time - 600s"}` },
  { id: "apt-update-cache", q: String.raw`fatal: [deb-1]: FAILED! => {"changed": false, "msg": "Failed to update apt cache: E:The repository 'http://ppa.example.internal/ubuntu noble Release' does not have a Release file."}` },
  { id: "world-writable-cfg", q: String.raw`[WARNING]: Ansible is being run in a world writable directory (/vagrant), ignoring it as an ansible.cfg source. For more information see https://docs.ansible.com/ansible/devel/reference_appendices/config.html#cfg-in-world-writable-dir` },
  { id: "file-mode-decimal", q: "I set mode: 644 in the copy task and now ls -l shows --w----r-T on the file, the permissions are wrong" },

  // ansible-core 2.19 and later word many errors differently (checked against ansible-core 2.21).
  { id: "yaml-tab", q: String.raw`[ERROR]: YAML parsing failed: Tabs are usually invalid in YAML.
Origin: /srv/deploy/site.yml:4:1` },
  { id: "yaml-unhashable-key", q: String.raw`[ERROR]: YAML parsing failed: This may be an issue with missing quotes around a template block.
Origin: /srv/deploy/site.yml:5:14` },
  { id: "yaml-expected-key", q: String.raw`[ERROR]: YAML parsing failed: While parsing a block collection did not find expected '-' indicator.` },
  { id: "include-removed", q: String.raw`ERROR! this task 'include' has extra params, which is only allowed in the following modules: raw, add_host, win_shell, script, command, import_tasks, include_tasks, include_vars, win_command, import_role, shell, group_by, meta, set_fact, include_role` },
  { id: "include-removed", q: String.raw`[ERROR]: The 'ansible.builtin.include' action plugin has been removed. Use include_tasks or import_tasks instead. This feature was removed from ansible-core in a release after 2023-05-16.` },
  { id: "dict-no-attribute", q: String.raw`fatal: [app-2]: FAILED! => {"msg": "Task failed: Finalization of task args for 'ansible.builtin.debug' failed: Error while resolving value for 'msg': object of type 'dict' has no attribute 'stdout'"}` },
  { id: "invalid-loop-data", q: String.raw`[ERROR]: The ` + "`loop`" + String.raw` value must resolve to a 'list', not 'dict'.
Provide a list of items/templates, or a template resolving to a list.` },
  { id: "lookup-file-not-found", q: String.raw`fatal: [localhost]: FAILED! => {"msg": "The 'file' lookup had an issue accessing the file 'files/id_ed25519.pub'. file not found, use -vvvvv to see paths searched"}` },
  { id: "lookup-file-not-found", q: String.raw`Error while resolving value for 'msg': The lookup plugin 'file' failed: Unable to access the file 'files/k.pub': File not found. Use -vvvvv to see paths searched.` },
  { id: "when-always-true", q: String.raw`[ERROR]: Task failed: A 'when' expression failed: Conditional result (True) was derived from value of type 'str' at '/srv/deploy/site.yml:3:13'. Conditionals must have a boolean result.` },
  { id: "errno-2", q: String.raw`[ERROR]: Task failed: Module failed: Error executing command: [Errno 2] No such file or directory: b'/opt/tools/bin/drain'` },
  { id: "template-error", q: String.raw`fatal: [web-3]: FAILED! => {"msg": "template error while templating string: Could not load \"to_nice_yml\": 'to_nice_yml'. String: {{ cfg | to_nice_yml }}. Could not load \"to_nice_yml\": 'to_nice_yml'"}` },

  // Ansible output that no entry explains: say so instead of guessing.
  { id: null, q: String.raw`ERROR! Unexpected Exception, this is probably a bug: 'NoneType' object is not iterable` },
  { id: null, q: String.raw`[DEPRECATION WARNING]: community.general.yaml has been deprecated. The plugin has been superseded by the the option result_format=yaml in callback plugin ansible.builtin.default from ansible-core 2.13 onwards.` }
];

const offTopic = [
  { tool: "python/mysql", q: String.raw`INFO:__main__:Connecting to production database...
pymysql.err.OperationalError: (1045, "Access denied for user 'admin'@'localhost'")
ERROR:__main__:CRITICAL: Database operation failed` },
  { tool: "mysql", q: String.raw`ERROR 1045 (28000): Access denied for user 'app'@'10.0.0.12' (using password: YES)` },
  { tool: "python/mysql", q: String.raw`pymysql.err.OperationalError: (2003, "Can't connect to MySQL server on 'db.example.internal' ([Errno 111] Connection refused)")` },
  { tool: "postgres", q: String.raw`psql: error: connection to server at "db.example.internal" (10.0.0.5), port 5432 failed: FATAL:  password authentication failed for user "app"` },
  { tool: "postgres", q: String.raw`FATAL:  database "app" does not exist` },
  { tool: "aws", q: String.raw`An error occurred (AccessDenied) when calling the PutObject operation: Access Denied` },
  { tool: "kubectl", q: String.raw`Error from server (Forbidden): pods is forbidden: User "system:serviceaccount:default:app" cannot list resource "pods" in API group "" in the namespace "default"` },
  { tool: "kubernetes", q: String.raw`Failed to pull image "registry.example.internal/app:1.2": rpc error: code = NotFound desc = failed to pull and unpack image "registry.example.internal/app:1.2": not found` },
  { tool: "docker", q: String.raw`docker: permission denied while trying to connect to the Docker daemon socket at unix:///var/run/docker.sock: Head "http://%2Fvar%2Frun%2Fdocker.sock/_ping": dial unix /var/run/docker.sock: connect: permission denied.` },
  { tool: "pip", q: String.raw`error: externally-managed-environment

× This environment is externally managed
╰─> To install Python packages system-wide, try apt install
    python3-xyz, where xyz is the package you are trying to
    install.` },
  { tool: "terraform", q: String.raw`Error: Inconsistent dependency lock file

The following dependency selections recorded in the lock file are inconsistent with the current configuration:
  - provider registry.terraform.io/hashicorp/aws: required by this configuration but no version is selected` },
  { tool: "git", q: String.raw`git@github.com: Permission denied (publickey).
fatal: Could not read from remote repository.

Please make sure you have the correct access rights
and the repository exists.` },
  { tool: "curl", q: String.raw`curl: (28) Failed to connect to api.example.internal port 443 after 30001 ms: Connection timed out` },
  { tool: "systemd", q: String.raw`Job for nginx.service failed because the control process exited with error code.
See "systemctl status nginx.service" and "journalctl -xeu nginx.service" for details.` },
  { tool: "python", q: String.raw`Traceback (most recent call last):
  File "/app/run.py", line 3, in <module>
    open("config.yaml")
FileNotFoundError: [Errno 2] No such file or directory: 'config.yaml'` },
  { tool: "python", q: String.raw`TypeError: unhashable type: 'list'` },
  { tool: "pyyaml", q: String.raw`yaml.scanner.ScannerError: mapping values are not allowed here
  in "config.yml", line 3, column 9` },
  { tool: "npm", q: String.raw`npm ERR! code ENOENT
npm ERR! syscall open
npm ERR! path /app/package.json
npm ERR! errno -2
npm ERR! enoent Could not read package.json: Error: ENOENT: no such file or directory, open '/app/package.json'` },
  { tool: "java", q: String.raw`java.net.ConnectException: Connection refused (Connection refused)` },
  { tool: "redis", q: String.raw`redis.exceptions.ConnectionError: Error 111 connecting to localhost:6379. Connection refused.` },
  { tool: "nginx", q: String.raw`nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)` },
  { tool: "github-actions", q: String.raw`Error: Process completed with exit code 1.` },
  { tool: "kubectl", q: String.raw`error: the server doesn't have a resource type "deploymentz"` },
  { tool: "linux", q: String.raw`sudo: a terminal is required to read the password; either use the -S option to read from standard input or configure an askpass helper` },
  { tool: "linux", q: String.raw`bash: /opt/tool/run.sh: Permission denied` },
  { tool: "python", q: String.raw`requests.exceptions.ReadTimeout: HTTPConnectionPool(host='api.example.internal', port=80): Read timed out. (read timeout=10)` }
];

module.exports = { onTopic, offTopic };
