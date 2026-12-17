// Errors as people paste them into Troubleshoot, with the entry each must open.
// onTopic: `expect` is the id that must come first, or null when no entry fits
// (the search must then say it has no exact answer). offTopic: errors from other
// tools, which must never open an entry or be labelled a match.
// Used by tests/check_fix_search.js.
"use strict";

const onTopic = [
  // Pod will not start
  { expect: "imagepullbackoff", q: `$ kubectl describe pod api-6f8d7c9b5-k2m4p
Events:
  Type     Reason     Age                From               Message
  ----     ------     ----               ----               -------
  Normal   Scheduled  2m                 default-scheduler  Successfully assigned shop/api-6f8d7c9b5-k2m4p to worker-1
  Warning  Failed     90s (x4 over 2m)   kubelet            Failed to pull image "registry.example.internal/shop/api:2.4.1": rpc error: code = NotFound desc = failed to pull and unpack image "registry.example.internal/shop/api:2.4.1": failed to resolve reference "registry.example.internal/shop/api:2.4.1": registry.example.internal/shop/api:2.4.1: not found
  Warning  Failed     90s (x4 over 2m)   kubelet            Error: ErrImagePull
  Normal   BackOff    60s (x6 over 2m)   kubelet            Back-off pulling image "registry.example.internal/shop/api:2.4.1"` },
  { expect: "imagepullbackoff", q: `api-6f8d7c9b5-k2m4p   0/1     ImagePullBackOff   0          4m12s` },
  { expect: "imagepullbackoff", q: `Error from server (BadRequest): container "api" in pod "api-6f8d7c9b5-k2m4p" is waiting to start: trying and failing to pull image` },
  { expect: "image-pull-rate-limit", q: `Warning  Failed  12s  kubelet  Failed to pull image "redis:7.2": failed to pull and unpack image "docker.io/library/redis:7.2": failed to copy: httpReadSeeker: failed open: unexpected status code https://registry-1.docker.io/v2/library/redis/manifests/sha256:3c4b...: 429 Too Many Requests - Server message: toomanyrequests: You have reached your unauthenticated pull rate limit. https://www.docker.com/increase-rate-limit` },
  { expect: "createcontainerconfigerror", q: `Warning  Failed     8s (x3 over 30s)  kubelet  Error: secret "payments-db" not found` },
  { expect: "createcontainerconfigerror", q: `payments-7b9c6d5f4-x8q2w   0/1     CreateContainerConfigError   0          45s` },
  { expect: "createcontainerconfigerror", q: `Error: couldn't find key API_TOKEN in Secret shop/payments` },
  { expect: "starterror-128", q: `Warning  Failed  3s  kubelet  Error: failed to create containerd task: failed to create shim task: OCI runtime create failed: runc create failed: unable to start container process: exec: "python": executable file not found in $PATH: unknown
    Last State:     Terminated
      Reason:       StartError
      Exit Code:    128` },
  { expect: "exec-format-error", q: `$ kubectl logs worker-5d6c7b8f9-r2t4y
exec /app/worker: exec format error` },
  { expect: "init-container-stuck", q: `NAME                    READY   STATUS                  RESTARTS      AGE
web-7c8d9f6b5-m3n4p     0/1     Init:CrashLoopBackOff   5 (70s ago)   6m` },
  { expect: "init-container-stuck", q: `Error from server (BadRequest): container "web" in pod "web-7c8d9f6b5-m3n4p" is waiting to start: PodInitializing` },
  { expect: "containercreating-stuck", q: `Warning  FailedMount  2m (x9 over 20m)  kubelet  MountVolume.SetUp failed for volume "config" : configmap "web-settings" not found` },
  { expect: "containercreating-stuck", q: `Error from server (BadRequest): container "web" in pod "web-7c8d9f6b5-m3n4p" is waiting to start: ContainerCreating` },
  { expect: "multi-attach", q: `Warning  FailedAttachVolume  3m  attachdetach-controller  Multi-Attach error for volume "pvc-5f1c2a3b-9d8e-4f7a-b6c5-1a2b3c4d5e6f" Volume is already exclusively attached to one node and can't be attached to another` },
  { expect: "apparmor-profile-not-found", q: `Warning  Failed  4s  kubelet  Error: failed to create containerd container: apparmor profile not found my-restricted-profile` },

  // Restarting or not Ready
  { expect: "crashloopbackoff", q: `2026-10-31T08:12:44Z  Warning  BackOff  pod/checkout-5c7d8e9f6-h4j5k  Back-off restarting failed container checkout in pod checkout-5c7d8e9f6-h4j5k_shop(9a8b7c6d-1234-4e5f-8a9b-0c1d2e3f4a5b)` },
  { expect: "crashloopbackoff", q: `checkout-5c7d8e9f6-h4j5k   0/1     CrashLoopBackOff   7 (3m ago)   14m` },
  { expect: "liveness-probe-failed", q: `Warning  Unhealthy  10s (x3 over 30s)  kubelet  Liveness probe failed: HTTP probe failed with statuscode: 500
Normal   Killing    10s                kubelet  Container api failed liveness probe, will be restarted` },
  { expect: "liveness-probe-failed", q: `Warning  Unhealthy  kubelet  Startup probe failed: Get "http://10.244.0.12:9000/started": context deadline exceeded (Client.Timeout exceeded while awaiting headers)` },
  { expect: "not-ready", q: `Warning  Unhealthy  5s (x12 over 2m)  kubelet  Readiness probe failed: Get "http://10.244.3.8:3000/health": dial tcp 10.244.3.8:3000: connect: connection refused` },
  { expect: "oomkilled", q: `    State:          Running
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
      Started:      Fri, 30 Oct 2026 21:04:11 +0000` },
  { expect: "oomkilled", q: `command terminated with exit code 137` },
  { expect: "config-not-reloaded", q: `I updated the configmap but the app still uses the old value after kubectl apply` },
  { expect: "secret-encoded-twice", q: `2026-10-31 07:01:22.481 UTC [88] FATAL:  password authentication failed for user "app"
2026-10-31 07:01:22.481 UTC [88] DETAIL:  Connection matched pg_hba.conf line 99: "host all all all scram-sha-256"` },
  { expect: "read-only-filesystem", q: `2026/10/31 09:00:01 [emerg] 1#1: mkdir() "/var/cache/nginx/client_temp" failed (30: Read-only file system)
nginx: [emerg] mkdir() "/var/cache/nginx/client_temp" failed (30: Read-only file system)` },
  { expect: "evicted", q: `Status:   Failed
Reason:   Evicted
Message:  The node was low on resource: memory. Threshold quantity: 100Mi, available: 82344Ki. Container api was using 1204400Ki, request is 256Mi, has larger consumption of memory.` },

  // Scheduling and storage
  { expect: "pending", q: `Warning  FailedScheduling  41s  default-scheduler  0/2 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, 1 Insufficient cpu. preemption: 0/2 nodes are available: 1 No preemption victims found for incoming pod, 1 Preemption is not helpful for scheduling.` },
  { expect: "pending", q: `0/4 nodes are available: 4 node(s) didn't match Pod's node affinity/selector.` },
  { expect: "pending", q: `Warning  FailedScheduling  default-scheduler  0/1 nodes are available: 1 Too many pods.` },
  { expect: "pending", q: `0/6 nodes are available: 6 Insufficient nvidia.com/gpu.` },
  { expect: "pending-no-events", q: `Pod is Pending with no events, Events: <none>, the scheduler pod kube-scheduler-control-plane is in CrashLoopBackOff` },
  { expect: "pending-anti-affinity", q: `Warning  FailedScheduling  12s  default-scheduler  0/3 nodes are available: 3 node(s) didn't match pod anti-affinity rules. preemption: 0/3 nodes are available: 3 No preemption victims found for incoming pod.` },
  { expect: "pending-preemption", q: `0/5 nodes are available: 5 Insufficient memory. preemption: 0/5 nodes are available: 5 No preemption victims found for incoming pod.` },
  { expect: "pending", q: `0/3 nodes are available: 3 node(s) didn't match Pod's node affinity/selector. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.` },
  { expect: "pvc-pending", q: `Warning  ProvisioningFailed  10s (x5 over 1m)  persistentvolume-controller  storageclass.storage.k8s.io "gp3-encrypted" not found` },
  { expect: "pvc-pending", q: `Warning  FailedScheduling  default-scheduler  0/3 nodes are available: pod has unbound immediate PersistentVolumeClaims. preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.` },
  { expect: "no-space-left", q: `Traceback (most recent call last):
  File "/app/export.py", line 41, in <module>
    out.write(chunk)
OSError: [Errno 28] No space left on device` },
  { expect: "daemonset-missing-node", q: `my DaemonSet log-agent shows DESIRED 2 but there are 3 nodes, the daemonset is not on every node` },
  { expect: "statefulset-stuck", q: `NAME   READY   AGE
db     0/3     15m
statefulset only creates db-0, the other replicas of the StatefulSet never start` },

  // Networking and traffic
  { expect: "service-no-endpoints", q: `$ kubectl describe svc checkout
Name:              checkout
Namespace:         shop
Selector:          app=checkout
Type:              ClusterIP
IP:                10.96.201.17
Port:              http  80/TCP
TargetPort:        8080/TCP
Endpoints:         <none>` },
  { expect: "service-no-endpoints", q: `error: unable to forward port because pod is not running. Current status=Pending
Error from server (ServiceUnavailable): no endpoints available for service "checkout"` },
  { expect: "connection-refused", q: `/ # wget -qO- http://checkout.shop:80
wget: can't connect to remote host (10.96.201.17): Connection refused` },
  { expect: "connection-refused", q: `curl: (7) Failed to connect to checkout.shop.svc.cluster.local port 8080 after 2 ms: Couldn't connect to server` },
  { expect: "intermittent-failures", q: `some requests fail and some work, the service endpoints list a pod from another deployment` },
  { expect: "dns-resolution", q: `curl: (6) Could not resolve host: checkout.shop.svc.cluster.local` },
  { expect: "dns-resolution", q: `dial tcp: lookup redis.cache.svc.cluster.local on 10.96.0.10:53: no such host` },
  { expect: "dns-resolution", q: `/ # nslookup checkout
;; connection timed out; no servers could be reached` },
  { expect: "ingress-404-503", q: `$ curl -i http://shop.example.internal/
HTTP/1.1 503 Service Temporarily Unavailable
Date: Sat, 31 Oct 2026 10:00:00 GMT
Content-Type: text/html
<center><h1>503 Service Temporarily Unavailable</h1></center>
<hr><center>nginx</center>` },
  { expect: "ingress-fake-certificate", q: `curl: (60) SSL certificate problem: self-signed certificate
* Server certificate:
*  subject: O=Acme Co; CN=Kubernetes Ingress Controller Fake Certificate` },
  { expect: "httproute-not-accepted", q: `  Parents:
    Conditions:
      Message:  No listeners included by this parent ref allowed this attachment.
      Reason:   NotAllowedByListeners
      Status:   False
      Type:     Accepted` },
  { expect: "loadbalancer-pending", q: `NAME       TYPE           CLUSTER-IP     EXTERNAL-IP   PORT(S)        AGE
frontend   LoadBalancer   10.96.18.204   <pending>     80:30412/TCP   45m` },

  // Deployments and jobs
  { expect: "replicaset-failedcreate", q: `Warning  FailedCreate  3m (x18 over 14m)  replicaset-controller  Error creating: pods "web-6d7f8c9b5-" is forbidden: exceeded quota: team-quota, requested: requests.cpu=500m, used: requests.cpu=3800m, limited: requests.cpu=4` },
  { expect: "replicaset-failedcreate", q: `Error creating: pods "api-5b6c7d8e9-" is forbidden: violates PodSecurity "baseline:latest": privileged (container "api" must not set securityContext.privileged=true)` },
  { expect: "rollout-stuck", q: `$ kubectl rollout status deployment/checkout -n shop
Waiting for deployment "checkout" rollout to finish: 2 out of 4 new replicas have been updated...
error: deployment "checkout" exceeded its progress deadline` },
  { expect: "rollout-paused", q: `Conditions:
  Type           Status   Reason
  ----           ------   ------
  Available      True     MinimumReplicasAvailable
  Progressing    Unknown  DeploymentPaused` },
  { expect: "helm-release-failed", q: `Error: UPGRADE FAILED: release shop failed, and has been rolled back due to atomic being set: context deadline exceeded` },
  { expect: "helm-release-failed", q: `Error: UPGRADE FAILED: another operation (install/upgrade/rollback) is in progress` },
  { expect: "job-backofflimitexceeded", q: `Warning  BackoffLimitExceeded  2m  job-controller  Job has reached the specified backoff limit
Status: Failed  Reason: BackoffLimitExceeded` },
  { expect: "cronjob-not-running", q: `Warning  JobAlreadyActive  cronjob-controller  Not starting job because prior execution is running and concurrency policy is Forbid` },
  { expect: "hpa-unknown", q: `NAME   REFERENCE        TARGETS              MINPODS   MAXPODS   REPLICAS   AGE
api    Deployment/api   cpu: <unknown>/60%   2         10        2          8m
Warning  FailedGetResourceMetric  horizontal-pod-autoscaler  failed to get cpu utilization: missing request for cpu in container api of Pod api-6f8d7c9b5-k2m4p` },
  { expect: "vpa-no-change", q: `the VPA shows a recommendation but the pods never change, Update Mode: Off` },
  { expect: "stale-image-tag", q: `I pushed a new image with the latest tag and redeployed but the old code is still running` },
  { expect: "terminating-forever", q: `pod is stuck Terminating for hours, kubectl delete pod hangs, there is a finalizer on it` },

  // Access and security
  { expect: "forbidden-403", q: `Error from server (Forbidden): deployments.apps is forbidden: User "system:serviceaccount:ci:deployer" cannot patch resource "deployments" in API group "apps" in the namespace "shop"` },
  { expect: "forbidden-403", q: `Error from server (Forbidden): pods is forbidden: User "jane" cannot list resource "pods" in API group "" at the cluster scope` },
  { expect: "no-resources-found", q: `$ kubectl get pods
No resources found in default namespace.` },
  { expect: "no-resources-found", q: `Error from server (NotFound): deployments.apps "checkout" not found` },
  { expect: "admission-policy-denied", q: `The pods "debug" is invalid: : ValidatingAdmissionPolicy 'require-team-label' with binding 'require-team-label-binding' denied request: every Pod needs a team label` },
  { expect: "webhook-failed", q: `Error from server (InternalError): error when creating "deploy.yaml": Internal error occurred: failed calling webhook "validate.kyverno.svc-fail": failed to call webhook: Post "https://kyverno-svc.kyverno.svc:443/validate/fail?timeout=10s": context deadline exceeded` },
  { expect: "image-vulnerabilities", q: `registry.example.internal/shop/api:2.4.1 (debian 12.7)
Total: 41 (UNKNOWN: 0, LOW: 20, MEDIUM: 14, HIGH: 5, CRITICAL: 2)` },
  { expect: "secrets-unencrypted", q: `etcdctl get /registry/secrets/shop/db-password shows the password in plain text` },
  { expect: "audit-who-deleted", q: `{"kind":"Event","apiVersion":"audit.k8s.io/v1","level":"RequestResponse","auditID":"5d4c3b2a","stage":"ResponseComplete","verb":"delete","user":{"username":"admin"},"objectRef":{"resource":"configmaps","namespace":"shop","name":"web-settings"}}` },
  { expect: "unauthorized", q: `$ kubectl get nodes
error: You must be logged in to the server (Unauthorized)` },
  { expect: "unauthorized", q: `E1031 09:14:02.123456   48211 memcache.go:265] couldn't get current server API group list: the server has asked for the client to provide credentials
error: You must be logged in to the server (the server has asked for the client to provide credentials)` },

  // Nodes and control plane
  { expect: "node-notready", q: `NAME       STATUS     ROLES    AGE   VERSION
worker-3   NotReady   <none>   61d   v1.33.2
  Ready            Unknown   Sat, 31 Oct 2026 09:58:00 +0000   NodeStatusUnknown   Kubelet stopped posting node status.` },
  { expect: "drain-blocked-pdb", q: `evicting pod shop/checkout-5c7d8e9f6-h4j5k
error when evicting pods/"checkout-5c7d8e9f6-h4j5k" -n "shop" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.` },
  { expect: "certificate-expired", q: `Unable to connect to the server: tls: failed to verify certificate: x509: certificate has expired or is not yet valid: current time 2027-11-02T08:00:00Z is after 2027-10-31T07:00:00Z` },
  { expect: "kubeadm-upgrade-fails", q: `[upgrade/version] FATAL: the --version argument is invalid due to these errors:
	- Specified version to upgrade to "v1.34.0" is higher than the kubeadm version "v1.33.4". Upgrade kubeadm first using the tool you used to install kubeadm` },
  { expect: "kubelet-upgrade-notready", q: `Oct 31 10:02:11 worker-1 systemd[1]: kubelet.service: Main process exited, code=exited, status=1/FAILURE
Warning: The unit file, source configuration file or drop-ins of kubelet.service changed on disk. Run 'systemctl daemon-reload' to reload units.` },
  { expect: "etcd-snapshot-fails", q: `$ ETCDCTL_API=3 etcdctl snapshot save /backup/etcd.db
{"level":"warn","ts":"2026-10-31T10:00:00.000Z","caller":"clientv3/retry_interceptor.go:62","msg":"retrying of unary invoker failed","error":"rpc error: code = DeadlineExceeded desc = latest balancer error: last connection error: connection error: desc = \\"transport: authentication handshake failed: tls: failed to verify certificate: x509: certificate signed by unknown authority\\""}
Error: context deadline exceeded` },
  { expect: "etcd-restore", q: `$ etcdutl snapshot restore /backup/etcd.db --data-dir /var/lib/etcd
Error: data-dir "/var/lib/etcd" not empty or already exists` },
  { expect: "namespace-terminating", q: `$ kubectl get ns old-team
NAME       STATUS        AGE
old-team   Terminating   3d
  NamespaceFinalizersRemaining   True   SomeFinalizersRemain   Some content in the namespace has finalizers remaining: kubernetes.io/pvc-protection in 2 resource instances` },
  { expect: "api-server-unreachable", q: `$ kubectl get pods
The connection to the server localhost:8080 was refused - did you specify the right host or port?` },
  { expect: "api-server-unreachable", q: `E1031 10:00:00.000000   12345 memcache.go:265] couldn't get current server API group list: Get "https://127.0.0.1:42611/api?timeout=32s": dial tcp 127.0.0.1:42611: connect: connection refused
The connection to the server 127.0.0.1:42611 was refused - did you specify the right host or port?` },
  { expect: "api-server-unreachable", q: `Error: Kubernetes cluster unreachable: Get "https://127.0.0.1:6443/version": dial tcp 127.0.0.1:6443: connect: connection refused` },
  { expect: "api-server-unreachable", q: `Unable to connect to the server: dial tcp: lookup api.cluster.example.internal on 127.0.0.53:53: no such host` },

  { expect: "x509-unknown-authority", q: `$ kubectl get pods
E1031 10:00:00.000000   20211 memcache.go:265] couldn't get current server API group list: Get "https://127.0.0.1:39211/api?timeout=32s": tls: failed to verify certificate: x509: certificate signed by unknown authority
Unable to connect to the server: tls: failed to verify certificate: x509: certificate signed by unknown authority` },
  { expect: "x509-unknown-authority", q: `Unable to connect to the server: x509: certificate signed by unknown authority (possibly because of "crypto/rsa: verification error" while trying to verify candidate authority certificate "kubernetes")` },
  { expect: "x509-unknown-authority", q: `Unable to connect to the server: x509: certificate is valid for 10.96.0.1, 10.0.0.10, not 198.51.100.7` },
  { expect: "sandbox-cni-failed", q: `web-7c8d9f6b5-m3n4p   0/1   ContainerCreating   0   9m
Warning  FailedCreatePodSandBox  2m (x30 over 9m)  kubelet  Failed to create pod sandbox: rpc error: code = Unknown desc = failed to setup network for sandbox "8b1c2d": plugin type="flannel" failed (add): failed to load flannel 'subnet.env' file: open /run/flannel/subnet.env: no such file or directory` },
  { expect: "sandbox-cni-failed", q: `  Ready  False  KubeletNotReady  container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady message:Network plugin returns error: cni plugin not initialized` },

  // Manifests
  { expect: "no-matches-for-kind", q: `$ kubectl apply -f ingress.yaml
error: resource mapping not found for name: "shop" namespace: "" from "ingress.yaml": no matches for kind "Ingress" in version "extensions/v1beta1"
ensure CRDs are installed first` },
  { expect: "no-matches-for-kind", q: `error: unable to recognize "monitor.yaml": no matches for kind "ServiceMonitor" in version "monitoring.coreos.com/v1"` },
  { expect: "yaml-parse-error", q: `$ kubectl apply -f deploy.yaml
error: error parsing deploy.yaml: error converting YAML to JSON: yaml: line 19: mapping values are not allowed in this context` },
  { expect: "yaml-parse-error", q: `error: error parsing service.yaml: error converting YAML to JSON: yaml: line 8: found character that cannot start any token` },
  { expect: "unknown-field", q: `Error from server (BadRequest): error when creating "deploy.yaml": Deployment in version "v1" cannot be handled as a Deployment: strict decoding error: unknown field "spec.template.spec.containers[0].imagePullpolicy"` },
  { expect: "unknown-field", q: `error: error validating "deploy.yaml": error validating data: ValidationError(Deployment.spec): unknown field "replica" in io.k8s.api.apps.v1.DeploymentSpec; if you choose to ignore these errors, turn validation off with --validate=false` },
  { expect: "field-immutable", q: `The Deployment "checkout" is invalid: spec.selector: Invalid value: v1.LabelSelector{MatchLabels:map[string]string{"app":"checkout-v2"}, MatchExpressions:[]v1.LabelSelectorRequirement(nil)}: field is immutable` },
  { expect: "field-immutable", q: `The Job "db-migrate" is invalid: spec.template: Invalid value: core.PodTemplateSpec{...}: field is immutable` },

  // Typed searches, not pasted errors
  { expect: "oomkilled", q: `OOMKilled` },
  { expect: "forbidden-403", q: `403` },
  { expect: "hpa-unknown", q: `hpa` },
  { expect: "crashloopbackoff", q: `crashloopbackoff` },
  { expect: "service-no-endpoints", q: `service has no endpoints` },

  // Kubernetes errors no entry covers yet: say so, do not guess
  { expect: null, q: `error: unable to upgrade connection: container not found ("web")` },
  { expect: "sandbox-cni-failed", q: `Warning  FailedCreatePodSandBox  kubelet  Failed to create pod sandbox: rpc error: code = Unknown desc = failed to setup network for sandbox "1a2b3c": plugin type="calico" failed (add): stat /var/lib/calico/nodename: no such file or directory` },
];

const offTopic = [
  // The owner's example: MySQL from a Python script.
  { q: `INFO:__main__:Connecting to production database...
pymysql.err.OperationalError: (1045, "Access denied for user 'admin'@'localhost'")
ERROR:__main__:CRITICAL: Database operation failed` },
  { q: `ERROR 1045 (28000): Access denied for user 'app'@'10.0.0.5' (using password: YES)` },
  { q: `ERROR 2003 (HY000): Can't connect to MySQL server on 'db.example.internal:3306' (111 "Connection refused")` },
  { q: `psql: error: connection to server at "db.example.internal" (10.0.0.12), port 5432 failed: Connection refused
	Is the server running on that host and accepting TCP/IP connections?` },
  { q: `An error occurred (AccessDenied) when calling the GetObject operation: Access Denied` },
  { q: `Error: error configuring Terraform AWS Provider: no valid credential sources for Terraform AWS Provider found.` },
  { q: `│ Error: Inconsistent dependency lock file
│ The following dependency selections recorded in the lock file are inconsistent with the current configuration:
│   - provider registry.terraform.io/hashicorp/aws: required by this configuration but no version is selected` },
  { q: `error: externally-managed-environment
× This environment is externally managed` },
  { q: `bash: ./deploy.sh: Permission denied` },
  { q: `Oct 31 10:00:00 web-1 sshd[2211]: Failed password for invalid user admin from 203.0.113.9 port 50122 ssh2` },
  { q: `fatal: unable to access 'https://github.example.internal/team/app.git/': Could not resolve proxy: proxy.example.internal` },
  { q: `remote: Permission to team/app.git denied to ci-bot.
fatal: unable to access 'https://github.com/team/app.git/': The requested URL returned error: 403` },
  { q: `java.net.SocketTimeoutException: Read timed out
	at java.base/sun.nio.ch.NioSocketImpl.timedRead(NioSocketImpl.java:288)` },
  { q: `npm ERR! code ENOENT
npm ERR! syscall open
npm ERR! path /app/package.json
npm ERR! errno -2
npm ERR! enoent Could not read package.json: Error: ENOENT: no such file or directory, open '/app/package.json'` },
  { q: `ModuleNotFoundError: No module named 'requests'` },
  { q: `docker: Error response from daemon: Conflict. The container name "/web" is already in use by container "4f5e6d7c8b9a". You have to remove (or rename) that container to be able to reuse that name.` },
  { q: `Failed to start nginx.service: Unit nginx.service not found.` },
  { q: `TASK [install packages] ***
fatal: [web1]: UNREACHABLE! => {"changed": false, "msg": "Failed to connect to the host via ssh: ssh: connect to host 192.0.2.10 port 22: Connection timed out", "unreachable": true}` },
  { q: `SC2086 (info): Double quote to prevent globbing and word splitting.` },
  { q: `redis.exceptions.ConnectionError: Error 111 connecting to localhost:6379. Connection refused.` },
  { q: `sqlite3.OperationalError: database is locked` },
  { q: `User admin not found` },
  { q: `Error response from daemon: Get "https://registry.example.internal/v2/": tls: failed to verify certificate: x509: certificate signed by unknown authority` },
];

module.exports = { onTopic, offTopic };
