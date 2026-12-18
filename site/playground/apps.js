// The apps a learner can deploy: for each, its repository as the playground's git server hands it
// over, one working version of each file they write, and the help for every step.
// Generated from playground/apps/ by scripts/build-playground.js: change those files, not this one.
"use strict";

(function (root) {
  root.NimbusPlaygroundApps = {
 "site": {
  "id": "site",
  "name": "Nimbus Site",
  "stack": "Static site on nginx",
  "stop": "Site",
  "blurb": "The café's public page: plain files served by nginx, with no code to run and no database. The gentlest place to start.",
  "probe": "/",
  "expect": "Nimbus Site",
  "asks": [
   "Get the site's code from https://git.nimbus.local/site.git and go into its folder. README.md tells you what it needs.",
   "In the site folder, write a Dockerfile, build it as site:1.0, and have it run as a user that is not root.",
   "Run a registry on localhost:5001, push the image there as localhost:5001/site:1.0, remove your local copy and pull it back from the registry.",
   "Run the site from localhost:5001/site:1.0 as a container, published on a port of this machine, and ask it for its page.",
   "Write compose.yaml for the site, start it with Docker Compose and check it answers.",
   "Create a kind cluster from kind-config.yaml and a namespace. Write the Deployment and Service file for the site. Apply them, and get every Pod Ready.",
   "Install the nginx Ingress controller from its Helm chart, then install the app's own chart (chart/site) as a release in a namespace of its own.",
   "Write an Ingress so that nginx sends http://site.local to the app, then make site.local lead to this machine.",
   "Reach it through each kind of Service, with curl: its ClusterIP from a test Pod inside the cluster, kubectl port-forward, a NodePort on the node's IP, a LoadBalancer's external IP, and http://site.local through the Ingress. Then open it in the browser."
  ],
  "how": [
   [
    [
     "Copy the repository, with its history.",
     "cd ~ && git clone https://git.nimbus.local/site.git"
    ],
    [
     "Go into it and look around.",
     "cd ~/site && ls -R public"
    ],
    [
     "Read how the site is served.",
     "cat README.md"
    ]
   ],
   [
    {
     "file": "Dockerfile",
     "why": "The recipe for the image: nginx set up to run without root, and the site's files copied to where nginx looks for them. nano Dockerfile opens the editor."
    },
    [
     "Build the image from the folder you are in.",
     "docker build -t site:1.0 ."
    ],
    [
     "See it among your images.",
     "docker images"
    ]
   ],
   [
    [
     "Run a registry of your own, on port 5001 of this machine. (Once is enough: every app shares it.)",
     "docker run -d -p 127.0.0.1:5001:5000 --name registry registry:2"
    ],
    [
     "An image goes to the registry its name points at, so give it that name.",
     "docker tag site:1.0 localhost:5001/site:1.0"
    ],
    [
     "Push it.",
     "docker push localhost:5001/site:1.0"
    ],
    [
     "Remove your local copy, to prove the next step really comes from the registry.",
     "docker rmi localhost:5001/site:1.0"
    ],
    [
     "Pull it back.",
     "docker pull localhost:5001/site:1.0"
    ]
   ],
   [
    [
     "Run it: nginx listens on 8080 inside the container, published on 8180 of this machine.",
     "docker run -d --name site -p 8180:8080 localhost:5001/site:1.0"
    ],
    [
     "Check it is up.",
     "docker ps"
    ],
    [
     "Ask for the page.",
     "curl -s localhost:8180/"
    ],
    [
     "Tidy up before the next step.",
     "docker rm -f site"
    ]
   ],
   [
    {
     "file": "compose.yaml",
     "why": "The same container, written down, so one command starts it the same way every time."
    },
    [
     "Start it.",
     "docker compose up -d"
    ],
    [
     "See it, then ask for the page (this file publishes it on 8181).",
     "docker compose ps"
    ],
    [
     "It should answer with the page.",
     "curl -s localhost:8181/"
    ],
    [
     "Stop and remove it.",
     "docker compose down"
    ]
   ],
   [
    [
     "A local cluster whose node takes ports 80 and 443, for the Ingress later. (Once is enough: every app shares it.)",
     "kind create cluster --name nimbus --config kind-config.yaml"
    ],
    [
     "Let the cluster reach your registry: put it on kind's network.",
     "docker network connect kind registry"
    ],
    [
     "Inside the node, localhost:5001 is the node itself. Make the folder for its registry settings.",
     "docker exec nimbus-control-plane mkdir -p /etc/containerd/certs.d/localhost:5001"
    ],
    [
     "And tell it that localhost:5001 means the registry container.",
     "docker exec nimbus-control-plane sh -c 'printf \"[host.\\\"http://registry:5000\\\"]\\n\" > /etc/containerd/certs.d/localhost:5001/hosts.toml'"
    ],
    [
     "A namespace keeps the app's objects together.",
     "kubectl create namespace site"
    ],
    {
     "file": "k8s/site.yaml",
     "why": "The site: a Deployment of two Pods from the registry image, and three Services for the last step (ClusterIP, NodePort, LoadBalancer)."
    },
    [
     "Send it to the cluster.",
     "kubectl apply -f k8s/site.yaml"
    ],
    [
     "Every Pod should become 1/1 Running.",
     "kubectl -n site get pods,svc"
    ]
   ],
   [
    [
     "Tell Helm where the nginx Ingress controller's chart lives.",
     "helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx"
    ],
    [
     "Install the controller, on the node's ports 80 and 443. (Once is enough: every app shares it.)",
     "helm install ingress-nginx ingress-nginx/ingress-nginx -n ingress-nginx --create-namespace --set controller.hostPort.enabled=true --set controller.service.type=NodePort"
    ],
    [
     "Read what the app's chart lets you set.",
     "cat chart/site/values.yaml"
    ],
    [
     "Install the chart as a release, in a namespace of its own.",
     "helm install site ./chart/site -n site-helm --create-namespace"
    ],
    [
     "See the releases.",
     "helm list -A"
    ]
   ],
   [
    {
     "file": "k8s/ingress.yaml",
     "why": "A rule for nginx: requests for the host site.local go to the Service site on port 80."
    },
    [
     "Apply it.",
     "kubectl apply -f k8s/ingress.yaml"
    ],
    [
     "Make the name site.local lead to this machine.",
     "echo '127.0.0.1 site.local' | sudo tee -a /etc/hosts"
    ],
    [
     "Ask the app by its URL.",
     "curl -s http://site.local/"
    ]
   ],
   [
    [
     "ClusterIP: only from inside the cluster, so ask from a throwaway Pod.",
     "kubectl run test --rm -i --image=curlimages/curl -n site -- curl -s http://site/"
    ],
    [
     "port-forward: a tunnel from this machine to the Service.",
     "kubectl -n site port-forward svc/site 8190:80"
    ],
    [
     "Ask through the tunnel.",
     "curl -s localhost:8190/"
    ],
    [
     "NodePort: find the node's address (INTERNAL-IP).",
     "kubectl get nodes -o wide"
    ],
    [
     "Ask the node on the Service's node port.",
     "curl -s http://172.18.0.2:30081/"
    ],
    [
     "LoadBalancer: on kind nothing hands out external IPs until this runs. (Once is enough.)",
     "cloud-provider-kind"
    ],
    [
     "Its EXTERNAL-IP is no longer <pending>.",
     "kubectl -n site get svc site-lb"
    ],
    [
     "Ask that address.",
     "curl -s http://$(kubectl -n site get svc site-lb -o jsonpath='{.status.loadBalancer.ingress[0].ip}')/"
    ],
    [
     "Ingress: by URL.",
     "curl -s http://site.local/"
    ],
    [
     "And see it as a visitor would.",
     "open http://site.local"
    ]
   ]
  ],
  "files": {
   ".dockerignore": ".git\nchart\nk8s\nREADME.md\n",
   "README.md": "# Nimbus Site\n\nThe café's public page, for practice: a static website in `public/`, with no code to run and\nno database. A web server only has to hand out the files. Not a real café.\n\n## Serving it\n\n| | |\n| --- | --- |\n| Files | everything in `public/` |\n| Server | nginx, which serves the files it finds in `/usr/share/nginx/html` |\n| Image | `nginxinc/nginx-unprivileged:1.27-alpine`: nginx set up to run as a user that is not root (number 101) |\n| Listens on | port `8080` (the plain `nginx` image listens on 80 and needs root to do it) |\n| Health | `GET /` answers with the page |\n\n## Kubernetes\n\n- `kind-config.yaml` creates a local cluster whose node takes ports 80 and 443 from your\n  machine, so an Ingress controller can serve on them:\n  `kind create cluster --name nimbus --config kind-config.yaml`.\n- The cluster pulls `localhost:5001/...` from the registry container once two things are true.\n  The registry is on kind's network: `docker network connect kind registry`. And the node knows\n  that `localhost:5001` means that container (kind's local-registry guide):\n\n  ```bash\n  docker exec nimbus-control-plane mkdir -p /etc/containerd/certs.d/localhost:5001\n  docker exec nimbus-control-plane sh -c 'printf \"[host.\\\"http://registry:5000\\\"]\\n\" > /etc/containerd/certs.d/localhost:5001/hosts.toml'\n  ```\n\n- `chart/site` is a Helm chart for the site. Read `values.yaml` first.\n- The nginx Ingress controller comes from its own chart, `ingress-nginx` in the repository\n  `https://kubernetes.github.io/ingress-nginx`. On kind, give it the node's ports with\n  `--set controller.hostPort.enabled=true --set controller.service.type=NodePort`.\n- A `LoadBalancer` Service stays `<pending>` on kind until `cloud-provider-kind` is running.\n",
   "chart/site/Chart.yaml": "apiVersion: v2\nname: site\ndescription: Nimbus Site, a practice static website served by nginx.\ntype: application\nversion: 0.1.0\nappVersion: \"1.0\"\n",
   "chart/site/templates/NOTES.txt": "Nimbus Site is installed as {{ .Release.Name }} in namespace {{ .Release.Namespace }}.\n\nReach it from this machine:\n  kubectl -n {{ .Release.Namespace }} port-forward service/{{ .Release.Name }} 8180:{{ .Values.service.port }}\n  curl http://localhost:8180/\n",
   "chart/site/templates/site.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{ .Release.Name }}\nspec:\n  replicas: {{ .Values.replicas }}\n  selector:\n    matchLabels:\n      app: {{ .Release.Name }}\n  template:\n    metadata:\n      labels:\n        app: {{ .Release.Name }}\n    spec:\n      securityContext:\n        runAsNonRoot: true\n      containers:\n        - name: site\n          image: \"{{ .Values.image.repository }}:{{ .Values.image.tag }}\"\n          ports:\n            - containerPort: 8080\n          readinessProbe:\n            httpGet:\n              path: /\n              port: 8080\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{ .Release.Name }}\nspec:\n  type: {{ .Values.service.type }}\n  selector:\n    app: {{ .Release.Name }}\n  ports:\n    - port: {{ .Values.service.port }}\n      targetPort: 8080\n",
   "chart/site/values.yaml": "# The site's image: the one you pushed to the local registry.\nimage:\n  repository: localhost:5001/site\n  tag: \"1.0\"\n\nreplicas: 2\n\nservice:\n  type: ClusterIP\n  port: 80\n",
   "kind-config.yaml": "# A one-node kind cluster that takes ports 80 and 443 from this machine for an Ingress controller.\nkind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n  - role: control-plane\n    kubeadmConfigPatches:\n      - |\n        kind: InitConfiguration\n        nodeRegistration:\n          kubeletExtraArgs:\n            node-labels: \"ingress-ready=true\"\n    extraPortMappings:\n      - containerPort: 80\n        hostPort: 80\n        protocol: TCP\n      - containerPort: 443\n        hostPort: 443\n        protocol: TCP\ncontainerdConfigPatches:\n  - |-\n    [plugins.\"io.containerd.grpc.v1.cri\".registry]\n      config_path = \"/etc/containerd/certs.d\"\n",
   "public/index.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Nimbus Site</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n  <main>\n    <h1>Nimbus Site</h1>\n    <p>The café's public page: a static website, served by nginx. A practice site: the café is made up.</p>\n    <h2>Opening hours</h2>\n    <ul>\n      <li>Monday to Friday: 7:30 to 17:00</li>\n      <li>Saturday: 9:00 to 14:00</li>\n      <li>Sunday: closed</li>\n    </ul>\n  </main>\n</body>\n</html>\n",
   "public/style.css": ":root { color-scheme: light dark; }\nbody { margin: 0; font: 17px/1.5 system-ui, sans-serif; }\nmain { max-width: 640px; margin: 0 auto; padding: 48px 20px; }\nh1 { font-size: 2.4rem; letter-spacing: -.02em; margin: 0 0 8px; }\nh2 { font-size: 1.2rem; margin: 32px 0 8px; }\nul { padding-left: 20px; }\n"
  },
  "solutions": {
   "Dockerfile": "FROM nginxinc/nginx-unprivileged:1.27-alpine\n\nCOPY public/ /usr/share/nginx/html/\n\nEXPOSE 8080\n",
   "compose.yaml": "# Nimbus Site on one machine: one container from the registry image.\nservices:\n  web:\n    image: localhost:5001/site:1.0\n    ports:\n      - \"8181:8080\"\n    restart: unless-stopped\n",
   "k8s/ingress.yaml": "apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: site\n  namespace: site\nspec:\n  ingressClassName: nginx\n  rules:\n    - host: site.local\n      http:\n        paths:\n          - path: /\n            pathType: Prefix\n            backend:\n              service:\n                name: site\n                port:\n                  number: 80\n",
   "k8s/site.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: site\n  namespace: site\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: site\n  template:\n    metadata:\n      labels:\n        app: site\n    spec:\n      securityContext:\n        runAsNonRoot: true\n      containers:\n        - name: site\n          image: localhost:5001/site:1.0\n          ports:\n            - containerPort: 8080\n          readinessProbe:\n            httpGet:\n              path: /\n              port: 8080\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: site\n  namespace: site\nspec:\n  selector:\n    app: site\n  ports:\n    - port: 80\n      targetPort: 8080\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: site-nodeport\n  namespace: site\nspec:\n  type: NodePort\n  selector:\n    app: site\n  ports:\n    - port: 80\n      targetPort: 8080\n      nodePort: 30081\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: site-lb\n  namespace: site\nspec:\n  type: LoadBalancer\n  selector:\n    app: site\n  ports:\n    - port: 80\n      targetPort: 8080\n"
  }
 },
 "cafe": {
  "id": "cafe",
  "name": "Nimbus Café",
  "stack": "Python + PostgreSQL",
  "stop": "Café",
  "blurb": "An order page and its API in one Python app, with orders kept in PostgreSQL. The full picture: an app, a database and its data.",
  "probe": "/api/menu",
  "expect": "\"places\"",
  "asks": [
   "Get the café's code from https://git.nimbus.local/cafe.git and go into its folder. README.md tells you what it needs.",
   "In the cafe folder, write a Dockerfile, build it as cafe:1.0, and have it run as a user that is not root.",
   "Run a registry on localhost:5001, push the image there as localhost:5001/cafe:1.0, remove your local copy and pull it back from the registry.",
   "Start PostgreSQL (with db/init.sql) and the café from localhost:5001/cafe:1.0 as two containers on a network you create, the café published on a port of this machine.",
   "Write compose.yaml for the café and its database, with a volume for the data, start both with Docker Compose and check the café answers.",
   "Create a kind cluster from kind-config.yaml and a namespace. Write the Deployment and Service files for the café and its database. Apply them, and get every Pod Ready.",
   "Install the nginx Ingress controller from its Helm chart, then install the app's own chart (chart/cafe) as a release in a namespace of its own.",
   "Write an Ingress so that nginx sends http://cafe.local to the app, then make cafe.local lead to this machine.",
   "Reach it through each kind of Service, with curl: its ClusterIP from a test Pod inside the cluster, kubectl port-forward, a NodePort on the node's IP, a LoadBalancer's external IP, and http://cafe.local through the Ingress. Then open it in the browser."
  ],
  "how": [
   [
    [
     "Copy the repository, with its history.",
     "cd ~ && git clone https://git.nimbus.local/cafe.git"
    ],
    [
     "Go into it and look around.",
     "cd ~/cafe && ls"
    ],
    [
     "Read what the app needs to run.",
     "cat README.md"
    ]
   ],
   [
    {
     "file": "Dockerfile",
     "why": "The recipe for the image: a Python base, the packages, the app's code, a user that is not root, and the command that starts it. nano Dockerfile opens the editor."
    },
    [
     "Build the image from the folder you are in.",
     "docker build -t cafe:1.0 ."
    ],
    [
     "See it among your images.",
     "docker images"
    ]
   ],
   [
    [
     "Run a registry of your own, on port 5001 of this machine. (Once is enough: every app shares it.)",
     "docker run -d -p 127.0.0.1:5001:5000 --name registry registry:2"
    ],
    [
     "An image goes to the registry its name points at, so give it that name.",
     "docker tag cafe:1.0 localhost:5001/cafe:1.0"
    ],
    [
     "Push it.",
     "docker push localhost:5001/cafe:1.0"
    ],
    [
     "Remove your local copy, to prove the next step really comes from the registry.",
     "docker rmi localhost:5001/cafe:1.0"
    ],
    [
     "Pull it back.",
     "docker pull localhost:5001/cafe:1.0"
    ]
   ],
   [
    [
     "Containers find each other by name only on a network you create.",
     "docker network create cafe-net"
    ],
    [
     "The database: its password, a volume for its data, and init.sql to create the tables.",
     "docker run -d --name db --network cafe-net -e POSTGRES_USER=cafe -e POSTGRES_PASSWORD=practice-only -e POSTGRES_DB=cafe -v cafe-data:/var/lib/postgresql/data -v $(pwd)/db/init.sql:/docker-entrypoint-initdb.d/init.sql:ro postgres:16-alpine"
    ],
    [
     "The café, from the registry image, told where its database is, on port 8080 of this machine.",
     "docker run -d --name cafe --network cafe-net -p 8080:8080 -e DATABASE_URL=postgresql://cafe:practice-only@db:5432/cafe localhost:5001/cafe:1.0"
    ],
    [
     "Check both are up, then ask the café.",
     "docker ps"
    ],
    [
     "It should say the database is ok.",
     "curl -s localhost:8080/api/health"
    ],
    [
     "Tidy up before the next step.",
     "docker rm -f cafe db"
    ]
   ],
   [
    {
     "file": "compose.yaml",
     "why": "The same two containers, written down: the database with its volume and init.sql, and the café waiting until the database is healthy."
    },
    [
     "Start both.",
     "docker compose up -d"
    ],
    [
     "See them, then ask the café (this file publishes it on 8081).",
     "docker compose ps"
    ],
    [
     "It should say the database is ok.",
     "curl -s localhost:8081/api/health"
    ],
    [
     "Stop and remove them; the volume keeps the data.",
     "docker compose down"
    ]
   ],
   [
    [
     "A local cluster whose node takes ports 80 and 443, for the Ingress later. (Once is enough: every app shares it.)",
     "kind create cluster --name nimbus --config kind-config.yaml"
    ],
    [
     "Let the cluster reach your registry: put it on kind's network.",
     "docker network connect kind registry"
    ],
    [
     "Inside the node, localhost:5001 is the node itself. Make the folder for its registry settings.",
     "docker exec nimbus-control-plane mkdir -p /etc/containerd/certs.d/localhost:5001"
    ],
    [
     "And tell it that localhost:5001 means the registry container.",
     "docker exec nimbus-control-plane sh -c 'printf \"[host.\\\"http://registry:5000\\\"]\\n\" > /etc/containerd/certs.d/localhost:5001/hosts.toml'"
    ],
    [
     "A namespace keeps the app's objects together.",
     "kubectl create namespace cafe"
    ],
    [
     "The database's tables, as a ConfigMap the database Pod mounts.",
     "kubectl -n cafe create configmap cafe-db-init --from-file=db/init.sql"
    ],
    {
     "file": "k8s/db.yaml",
     "why": "The database: a Secret for its password, a StatefulSet with a volume claim, and a Service called db."
    },
    {
     "file": "k8s/app.yaml",
     "why": "The café: a Deployment of two Pods from the registry image, and three Services for the last step (ClusterIP, NodePort, LoadBalancer)."
    },
    [
     "Send both files to the cluster.",
     "kubectl apply -f k8s/db.yaml -f k8s/app.yaml"
    ],
    [
     "Every Pod should become 1/1 Running.",
     "kubectl -n cafe get pods,svc"
    ]
   ],
   [
    [
     "Tell Helm where the nginx Ingress controller's chart lives.",
     "helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx"
    ],
    [
     "Install the controller, on the node's ports 80 and 443. (Once is enough: every app shares it.)",
     "helm install ingress-nginx ingress-nginx/ingress-nginx -n ingress-nginx --create-namespace --set controller.hostPort.enabled=true --set controller.service.type=NodePort"
    ],
    [
     "Read what the app's chart lets you set.",
     "cat chart/cafe/values.yaml"
    ],
    [
     "Install the chart as a release, in a namespace of its own.",
     "helm install cafe ./chart/cafe -n cafe-helm --create-namespace"
    ],
    [
     "See the releases.",
     "helm list -A"
    ]
   ],
   [
    {
     "file": "k8s/ingress.yaml",
     "why": "A rule for nginx: requests for the host cafe.local go to the Service cafe on port 80."
    },
    [
     "Apply it.",
     "kubectl apply -f k8s/ingress.yaml"
    ],
    [
     "Make the name cafe.local lead to this machine.",
     "echo '127.0.0.1 cafe.local' | sudo tee -a /etc/hosts"
    ],
    [
     "Ask the app by its URL.",
     "curl -s http://cafe.local/api/health"
    ]
   ],
   [
    [
     "ClusterIP: only from inside the cluster, so ask from a throwaway Pod.",
     "kubectl run test --rm -i --image=curlimages/curl -n cafe -- curl -s http://cafe/api/health"
    ],
    [
     "port-forward: a tunnel from this machine to the Service.",
     "kubectl -n cafe port-forward svc/cafe 8090:80"
    ],
    [
     "Ask through the tunnel.",
     "curl -s localhost:8090/api/health"
    ],
    [
     "NodePort: find the node's address (INTERNAL-IP).",
     "kubectl get nodes -o wide"
    ],
    [
     "Ask the node on the Service's node port.",
     "curl -s http://172.18.0.2:30080/api/health"
    ],
    [
     "LoadBalancer: on kind nothing hands out external IPs until this runs. (Once is enough.)",
     "cloud-provider-kind"
    ],
    [
     "Its EXTERNAL-IP is no longer <pending>.",
     "kubectl -n cafe get svc cafe-lb"
    ],
    [
     "Ask that address.",
     "curl -s http://$(kubectl -n cafe get svc cafe-lb -o jsonpath='{.status.loadBalancer.ingress[0].ip}')/api/health"
    ],
    [
     "Ingress: by URL.",
     "curl -s http://cafe.local/api/health"
    ],
    [
     "And see it as a visitor would.",
     "open http://cafe.local"
    ]
   ]
  ],
  "files": {
   ".dockerignore": ".git\n.venv\n**/__pycache__\n**/*.pyc\napp/test_*.py\nchart\nk8s\n",
   ".gitignore": ".venv/\n__pycache__/\n",
   "README.md": "# Nimbus Café\n\nA small café-delivery app for practice: an order page and its API in one Python app\n(`app/app.py`, standard library plus `psycopg`), with orders kept in PostgreSQL.\nNot a real café: the menu and every order are made up.\n\n## The app\n\n| | |\n| --- | --- |\n| Runs with | `python3 app.py`, from `app/`, on Python 3.12 |\n| Packages | `app/requirements.txt` |\n| Listens on | port `8080` (or `$PORT`) |\n| Database | `DATABASE_URL`, such as `postgresql://cafe:PASSWORD@HOST:5432/cafe` |\n| Settings | `TAX_RATE`, a fraction (default `0.20`) |\n| Health | `GET /api/health` answers `{\"status\": \"ok\", \"database\": \"ok\"}` |\n| API | `GET /api/menu`, `GET /api/quote?latte=2`, `GET /api/orders`, `POST /api/orders` |\n\n## The database\n\nPostgreSQL 16 (`postgres:16-alpine`), with user `cafe` and database `cafe`. `db/init.sql`\ncreates the menu and the orders table; the official image runs any file placed in\n`/docker-entrypoint-initdb.d/` the first time it starts with an empty data directory.\nKeep its data (`/var/lib/postgresql/data`) on a volume, or orders vanish with the container.\n\n## Kubernetes\n\n- `kind-config.yaml` creates a local cluster whose node takes ports 80 and 443 from your\n  machine and carries the `ingress-ready=true` label, so an Ingress controller can serve on them:\n  `kind create cluster --name nimbus --config kind-config.yaml`.\n- The cluster pulls `localhost:5001/...` from the registry container once two things are true.\n  The registry is on kind's network: `docker network connect kind registry`. And the node knows\n  that `localhost:5001` means that container (kind's local-registry guide):\n\n  ```bash\n  docker exec nimbus-control-plane mkdir -p /etc/containerd/certs.d/localhost:5001\n  docker exec nimbus-control-plane sh -c 'printf \"[host.\\\"http://registry:5000\\\"]\\n\" > /etc/containerd/certs.d/localhost:5001/hosts.toml'\n  ```\n\n- `chart/cafe` is a Helm chart for the café and its database. Read `values.yaml` first.\n- The nginx Ingress controller comes from its own chart, `ingress-nginx` in the repository\n  `https://kubernetes.github.io/ingress-nginx`. On kind, give it the node's ports with\n  `--set controller.hostPort.enabled=true --set controller.service.type=NodePort`.\n- A `LoadBalancer` Service stays `<pending>` on kind until `cloud-provider-kind` is running:\n  it hands out an address on kind's network for each one.\n",
   "app/app.py": "\"\"\"Nimbus Café: the order page and its API in one Python app, with orders kept in PostgreSQL.\n\nA practice app for DevOps Nimbus: not a real café, and every order is made up.\n\"\"\"\nimport json\nimport os\nfrom decimal import Decimal\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom pathlib import Path\nfrom urllib.parse import parse_qsl\n\nimport psycopg\n\nDATABASE_URL = os.environ.get(\"DATABASE_URL\", \"postgresql://cafe:cafe@localhost:5432/cafe\")\nPORT = int(os.environ.get(\"PORT\", \"8080\"))\nTAX_RATE = Decimal(os.environ.get(\"TAX_RATE\", \"0.20\"))\n# Made-up places to deliver to: the app never asks anyone for a real address.\nPLACES = (\"Office, level 3\", \"Studio, level 1\", \"Lab, level 5\", \"Front desk\")\n\nTYPES = {\".html\": \"text/html; charset=utf-8\", \".css\": \"text/css\", \".js\": \"text/javascript\", \".svg\": \"image/svg+xml\"}\nSECURITY = {\n    \"Content-Security-Policy\": \"default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'\",\n    \"X-Content-Type-Options\": \"nosniff\",\n    \"Referrer-Policy\": \"no-referrer\",\n}\n\n\ndef load_static(root):\n    \"\"\"Every file the page may ask for, read once at start: requests can reach nothing else.\"\"\"\n    files = {}\n    for path in Path(root).rglob(\"*\"):\n        if path.is_file() and path.suffix in TYPES:\n            files[\"/\" + path.relative_to(root).as_posix()] = (path.read_bytes(), TYPES[path.suffix])\n    files[\"/\"] = files[\"/index.html\"]\n    return files\n\n\nSTATIC = load_static(Path(__file__).with_name(\"static\"))\n\n\ndef connect():\n    return psycopg.connect(DATABASE_URL, connect_timeout=3)\n\n\ndef price_order(menu, items):\n    \"\"\"Total for {\"name\": quantity}, tax included. Raises ValueError for anything not on the menu.\"\"\"\n    if not isinstance(items, dict) or not items:\n        raise ValueError(\"empty order\")\n    if any(name not in menu or not isinstance(q, int) or isinstance(q, bool) or not 0 < q <= 50 for name, q in items.items()):\n        raise ValueError(\"unknown item or bad quantity\")\n    subtotal = sum(menu[name] * q for name, q in items.items())\n    return (subtotal * (1 + TAX_RATE)).quantize(Decimal(\"0.01\"))\n\n\nclass Handler(BaseHTTPRequestHandler):\n    server_version = \"NimbusCafe\"\n    sys_version = \"\"\n\n    def do_GET(self):\n        path = self.path.split(\"?\", 1)[0]\n        if not path.startswith(\"/api/\"):\n            page = STATIC.get(path)\n            if not page:\n                return self.reply(404, {\"error\": \"not found\"})\n            return self.send(200, page[0], page[1])\n        try:\n            if path == \"/api/health\":\n                with connect() as db:\n                    db.execute(\"SELECT 1\")\n                return self.reply(200, {\"status\": \"ok\", \"database\": \"ok\"})\n            if path == \"/api/menu\":\n                with connect() as db:\n                    rows = db.execute(\"SELECT name, category, label, description, price FROM menu ORDER BY position\").fetchall()\n                return self.reply(200, {\n                    \"places\": PLACES,\n                    \"items\": [{\"name\": n, \"category\": c, \"label\": l, \"description\": d, \"price\": float(p), \"image\": f\"/img/{n}.svg\"}\n                              for n, c, l, d, p in rows],\n                })\n            if path == \"/api/quote\":\n                items = {name: int(q) for name, q in parse_qsl(self.path.split(\"?\", 1)[1] if \"?\" in self.path else \"\")}\n                with connect() as db:\n                    menu = dict(db.execute(\"SELECT name, price FROM menu\").fetchall())\n                return self.reply(200, {\"total\": float(price_order(menu, items))})\n            if path == \"/api/orders\":\n                with connect() as db:\n                    rows = db.execute(\"SELECT id, items, deliver_to, total, created_at FROM orders ORDER BY id DESC LIMIT 10\").fetchall()\n                return self.reply(200, [{\"id\": i, \"items\": it, \"deliver_to\": to, \"total\": float(t), \"at\": c.isoformat(timespec=\"seconds\")}\n                                        for i, it, to, t, c in rows])\n        except ValueError:\n            return self.reply(400, {\"error\": \"unknown item or bad quantity\"})\n        except psycopg.OperationalError as error:\n            return self.reply(503, {\"status\": \"degraded\", \"database\": \"unreachable\", \"detail\": str(error).splitlines()[0]})\n        return self.reply(404, {\"error\": \"not found\"})\n\n    def do_HEAD(self):\n        self.head = True\n        self.do_GET()\n\n    def do_POST(self):\n        if self.path != \"/api/orders\":\n            return self.reply(404, {\"error\": \"not found\"})\n        try:\n            length = int(self.headers.get(\"Content-Length\", \"0\"))\n            order = json.loads(self.rfile.read(min(length, 10_000)) or b\"{}\")\n            items, deliver_to = order.get(\"items\"), order.get(\"deliver_to\")\n            if deliver_to not in PLACES:\n                raise ValueError(\"unknown place\")\n            with connect() as db:\n                menu = dict(db.execute(\"SELECT name, price FROM menu\").fetchall())\n                total = price_order(menu, items)\n                order_id = db.execute(\n                    \"INSERT INTO orders (items, deliver_to, total) VALUES (%s, %s, %s) RETURNING id\",\n                    (json.dumps(items), deliver_to, total),\n                ).fetchone()[0]\n            return self.reply(201, {\"id\": order_id, \"total\": float(total)})\n        except (ValueError, AttributeError, json.JSONDecodeError):\n            return self.reply(400, {\"error\": \"unknown item, bad quantity or unknown place\"})\n        except psycopg.OperationalError:\n            return self.reply(503, {\"error\": \"the database is unreachable\"})\n\n    def reply(self, status, body):\n        self.send(status, json.dumps(body).encode(), \"application/json\")\n\n    def send(self, status, data, kind):\n        self.send_response(status)\n        self.send_header(\"Content-Type\", kind)\n        self.send_header(\"Content-Length\", str(len(data)))\n        for name, value in SECURITY.items():\n            self.send_header(name, value)\n        self.end_headers()\n        if not getattr(self, \"head\", False):\n            self.wfile.write(data)\n\n    def log_message(self, fmt, *args):\n        print(f\"{self.command} {self.path.split('?', 1)[0]} {args[1] if len(args) > 1 else ''}\", flush=True)\n\n\nif __name__ == \"__main__\":\n    print(f\"Nimbus Café on :{PORT}\", flush=True)\n    ThreadingHTTPServer((\"0.0.0.0\", PORT), Handler).serve_forever()\n",
   "app/requirements.txt": "psycopg[binary]==3.2.3\n",
   "app/static/app.js": "// Nimbus Café order page: reads the menu, keeps a basket, and places orders through /api.\n\"use strict\";\n\nconst TAX = 0.2;\nconst basket = {};\nlet menu = [];\nlet category = \"All\";\nconst $ = (id) => document.getElementById(id);\nconst el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };\nconst money = (n) => n.toFixed(2);\nconst phone = matchMedia(\"(max-width: 860px)\");\n\n// The total rolls to its new value, from wherever it is now.\nlet shownTotal = 0, stopTotal = () => {};\nfunction rollTotal(to) {\n  stopTotal();\n  stopTotal = Motion.spring({ from: shownTotal, to, response: 0.35, frame: (x) => { shownTotal = x; $(\"total\").textContent = money(x); } });\n}\n\n// A dot flies from the tapped card to the basket, so the eye follows where the item went.\nfunction fly(from) {\n  if (Motion.reduced.matches) return;\n  const target = phone.matches ? $(\"jump\") : $(\"basket\");\n  if (!target || target.hidden) return;\n  const a = from.getBoundingClientRect(), b = target.getBoundingClientRect();\n  const dot = el(\"span\", \"dot\");\n  document.body.append(dot);\n  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + Math.min(40, b.height / 2);\n  let x = x0, y = y0, done = 0;\n  const place = () => { dot.style.transform = `translate(${x - 7}px, ${y - 7}px)`; };\n  const end = () => { if (++done === 2) { dot.remove(); Motion.pop(target, 0.04); } };\n  place();\n  Motion.spring({ from: x0, to: x1, response: 0.5, frame: (v) => { x = v; place(); }, rest: end });\n  Motion.spring({ from: y0, to: y1, velocity: -900, response: 0.5, frame: (v) => { y = v; place(); }, rest: end });\n}\n\nasync function api(path, options) {\n  const response = await fetch(`/api${path}`, options);\n  const body = await response.json().catch(() => ({}));\n  if (!response.ok) throw new Error(body.error || body.detail || `HTTP ${response.status}`);\n  return body;\n}\n\nfunction stepper(item) {\n  const box = el(\"div\", \"stepper\");\n  const less = el(\"button\", null, \"−\"), more = el(\"button\", null, \"+\");\n  less.type = more.type = \"button\";\n  less.setAttribute(\"aria-label\", `One less ${item.label}`);\n  more.setAttribute(\"aria-label\", `One more ${item.label}`);\n  less.addEventListener(\"click\", () => change(item.name, -1));\n  more.addEventListener(\"click\", (e) => { change(item.name, 1); fly(e.currentTarget); });\n  box.append(less, el(\"span\", \"count\", String(basket[item.name])), more);\n  return box;\n}\n\nfunction card(item) {\n  const c = el(\"article\", \"card\");\n  c.dataset.name = item.name;\n  const img = el(\"img\");\n  img.src = item.image;\n  img.alt = \"\";\n  img.width = 240; img.height = 180;\n  const body = el(\"div\", \"card-body\");\n  body.append(el(\"h3\", null, item.label), el(\"p\", \"desc\", item.description));\n  const foot = el(\"div\", \"card-foot\");\n  foot.append(el(\"span\", \"price\", money(item.price)));\n  if (basket[item.name]) foot.append(stepper(item));\n  else {\n    const add = el(\"button\", \"add\", \"Add\");\n    add.type = \"button\";\n    add.setAttribute(\"aria-label\", `Add ${item.label}`);\n    add.addEventListener(\"click\", (e) => { fly(e.currentTarget); change(item.name, 1); });\n    foot.append(add);\n  }\n  c.append(img, body, foot);\n  return c;\n}\n\nfunction change(name, by) {\n  basket[name] = Math.max(0, (basket[name] || 0) + by);\n  if (!basket[name]) delete basket[name];\n  draw();\n  const count = [...$(\"menu\").querySelectorAll(\".card\")].find((c) => c.dataset.name === name)?.querySelector(\".count, .stepper\");\n  if (count) Motion.pop(count);\n}\n\nfunction draw() {\n  const categories = [\"All\", ...new Set(menu.map((i) => i.category))];\n  if ($(\"tabs\").childElementCount !== categories.length + 1) {\n    $(\"tabs\").replaceChildren(el(\"span\", \"tab-light\"), ...categories.map((name) => {\n      const b = el(\"button\", \"tab\", name);\n      b.type = \"button\";\n      b.addEventListener(\"click\", () => { category = name; draw(); });\n      return b;\n    }));\n  }\n  for (const b of $(\"tabs\").querySelectorAll(\".tab\")) b.setAttribute(\"aria-pressed\", String(b.textContent === category));\n  slideTabLight();\n  $(\"menu\").replaceChildren(...menu.filter((i) => category === \"All\" || i.category === category).map(card));\n  const chosen = menu.filter((i) => basket[i.name]);\n  $(\"lines\").replaceChildren(...chosen.map((i) => {\n    const li = el(\"li\");\n    li.append(el(\"span\", null, `${basket[i.name]} × ${i.label}`), el(\"span\", null, money(i.price * basket[i.name])));\n    return li;\n  }));\n  const subtotal = chosen.reduce((sum, i) => sum + i.price * basket[i.name], 0);\n  $(\"empty\").hidden = chosen.length > 0;\n  $(\"subtotal\").textContent = money(subtotal);\n  $(\"tax\").textContent = money(subtotal * TAX);\n  rollTotal(subtotal * (1 + TAX));\n  $(\"place\").disabled = !chosen.length;\n  const count = chosen.reduce((n, i) => n + basket[i.name], 0);\n  $(\"jump\").hidden = !count || sheetOpen;\n  $(\"jump\").textContent = `View basket · ${count} item${count === 1 ? \"\" : \"s\"} · ${money(subtotal * (1 + TAX))}`;\n}\n\n// The highlight slides between tabs, from where it is now.\nlet light = { x: 0, w: 0 }, stopLight = [];\nfunction slideTabLight() {\n  const on = $(\"tabs\").querySelector('.tab[aria-pressed=\"true\"]'), bar = $(\"tabs\").querySelector(\".tab-light\");\n  if (!on || !bar) return;\n  const to = { x: on.offsetLeft, w: on.offsetWidth };\n  const draw = () => { bar.style.transform = `translateX(${light.x}px)`; bar.style.width = `${light.w}px`; };\n  if (!light.w) { light = to; draw(); return; }\n  stopLight.forEach((s) => s());\n  stopLight = [\n    Motion.spring({ from: light.x, to: to.x, response: 0.35, frame: (v) => { light.x = v; draw(); } }),\n    Motion.spring({ from: light.w, to: to.w, response: 0.35, frame: (v) => { light.w = v; draw(); } }),\n  ];\n}\n\n// On a phone the basket is a sheet: it rises from the bar that opened it, follows the finger,\n// keeps the finger's speed when let go, and goes back down the way it came.\nlet sheetOpen = false, sheetY = 0, stopSheet = () => {};\nconst sheetHeight = () => $(\"basket\").offsetHeight + 24;\nfunction placeSheet(y) {\n  sheetY = y;\n  $(\"basket\").style.transform = `translateY(${Math.max(y, -40)}px)`;\n  $(\"scrim\").style.opacity = String(Math.max(0, 1 - y / sheetHeight()) * 0.4);\n}\nfunction moveSheet(open, velocity = 0) {\n  sheetOpen = open;\n  stopSheet();\n  $(\"scrim\").hidden = false;\n  $(\"basket\").classList.add(\"sheet-live\");\n  draw();\n  stopSheet = Motion.spring({\n    from: sheetY, to: open ? 0 : sheetHeight(), velocity, damping: velocity ? 0.8 : 1, response: velocity ? 0.3 : 0.38,\n    frame: placeSheet,\n    rest: () => { if (!open) { $(\"scrim\").hidden = true; $(\"basket\").classList.remove(\"sheet-live\"); $(\"basket\").style.transform = \"\"; $(\"jump\").focus(); } },\n  });\n  if (open) $(\"basket\").querySelector(\"h2\").focus({ preventScroll: true });\n}\n$(\"jump\").addEventListener(\"click\", () => { placeSheet(sheetHeight()); moveSheet(true); });\n$(\"scrim\").addEventListener(\"click\", () => moveSheet(false));\ndocument.addEventListener(\"keydown\", (e) => { if (e.key === \"Escape\" && sheetOpen) moveSheet(false); });\n$(\"grip\").addEventListener(\"pointerdown\", (e) => {\n  if (!phone.matches) return;\n  stopSheet();\n  $(\"grip\").setPointerCapture(e.pointerId);\n  const start = e.clientY - sheetY, trail = [[e.clientY, e.timeStamp]];\n  const move = (m) => {\n    const y = m.clientY - start;\n    placeSheet(y < 0 ? Motion.rubberband(y, sheetHeight()) : y);\n    trail.push([m.clientY, m.timeStamp]); if (trail.length > 5) trail.shift();\n  };\n  const up = (u) => {\n    $(\"grip\").removeEventListener(\"pointermove\", move);\n    const [[y0, t0], [y1, t1]] = [trail[0], trail.at(-1)];\n    const velocity = t1 > t0 ? ((y1 - y0) / (t1 - t0)) * 1000 : 0;\n    moveSheet(sheetY + Motion.project(velocity) < sheetHeight() / 2, velocity);\n  };\n  $(\"grip\").addEventListener(\"pointermove\", move);\n  $(\"grip\").addEventListener(\"pointerup\", up, { once: true });\n  $(\"grip\").addEventListener(\"pointercancel\", up, { once: true });\n});\n\nasync function drawOrders() {\n  const orders = await api(\"/orders\");\n  const label = Object.fromEntries(menu.map((i) => [i.name, i.label]));\n  $(\"orders\").replaceChildren(...orders.map((o) => {\n    const li = el(\"li\");\n    li.append(el(\"strong\", null, `#${o.id}`), el(\"span\", null, Object.entries(o.items).map(([n, q]) => `${q} ${label[n] || n}`).join(\", \")), el(\"span\", \"muted\", `to ${o.deliver_to}`), el(\"span\", null, money(o.total)));\n    return li;\n  }));\n}\n\n$(\"place\").addEventListener(\"click\", async () => {\n  $(\"place\").disabled = true;\n  try {\n    const order = await api(\"/orders\", { method: \"POST\", headers: { \"Content-Type\": \"application/json\" }, body: JSON.stringify({ items: basket, deliver_to: $(\"deliver\").value }) });\n    $(\"message\").textContent = `Order #${order.id} placed: ${money(order.total)}, on its way to ${$(\"deliver\").value}.`;\n    $(\"message\").className = \"message ok\";\n    for (const name of Object.keys(basket)) delete basket[name];\n    draw();\n    await drawOrders();\n    if (sheetOpen) setTimeout(() => moveSheet(false), 900);\n  } catch (error) {\n    $(\"message\").textContent = `Could not place the order: ${error.message}`;\n    $(\"message\").className = \"message bad\";\n    draw();\n  }\n});\n\n(async () => {\n  try {\n    await api(\"/health\");\n    $(\"status\").textContent = \"Kitchen open\";\n    $(\"status\").className = \"status ok\";\n    const data = await api(\"/menu\");\n    menu = data.items;\n    $(\"deliver\").replaceChildren(...data.places.map((p) => el(\"option\", null, p)));\n    draw();\n    await drawOrders();\n  } catch (error) {\n    $(\"status\").textContent = `Kitchen closed: ${error.message}`;\n    $(\"status\").className = \"status bad\";\n  }\n})();\n",
   "app/static/img/americano.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f3e7dc\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M104 42c-6-8 6-12 0-20M120 38c-6-8 6-12 0-20M136 42c-6-8 6-12 0-20\" fill=\"none\" stroke=\"#c9b8a8\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"120.0\" cy=\"134\" rx=\"62.400000000000006\" ry=\"9\" fill=\"#fff\" stroke=\"#e2d6cb\" stroke-width=\"2\"/><path d=\"M156 82c22 0 22 36 0 36\" fill=\"none\" stroke=\"#d26a3b\" stroke-width=\"7\"/><path d=\"M80 70h80l-6 58c-1 6-5 9-11 9h-46c-6 0-10-3-11-9z\" fill=\"#d26a3b\"/><ellipse cx=\"120.0\" cy=\"70\" rx=\"40.0\" ry=\"9\" fill=\"#4a2a17\"/></svg>\n",
   "app/static/img/breakfast.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#e6f0e1\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M72 92c0-24 20-40 48-40s48 16 48 40v24c0 12-10 20-22 20h-52c-12 0-22-8-22-20z\" fill=\"#3f6fa8\"/><path d=\"M168 98c18 0 18 26 0 26\" fill=\"none\" stroke=\"#3f6fa8\" stroke-width=\"7\"/><path d=\"M72 104l-22-14c-4-2-8 2-6 6l14 20\" fill=\"#3f6fa8\"/><rect x=\"108\" y=\"40\" width=\"24\" height=\"12\" rx=\"4\" fill=\"#2d5486\"/><circle cx=\"120\" cy=\"36\" r=\"5\" fill=\"#2d5486\"/><path d=\"M84 104h72\" stroke=\"#fff\" stroke-width=\"3\" opacity=\".5\"/></svg>\n",
   "app/static/img/cake.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f8ecd2\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M62 128l102-58 14 58z\" fill=\"#f5d67a\"/><path d=\"M62 128h116v18H62z\" fill=\"#e9c25a\"/><path d=\"M62 128l102-58 14 58\" fill=\"none\" stroke=\"#fff\" stroke-width=\"7\" stroke-linejoin=\"round\"/><path d=\"M62 137h116\" stroke=\"#d8a93a\" stroke-width=\"3\"/><circle cx=\"150\" cy=\"66\" r=\"9\" fill=\"#f4d03f\"/></svg>\n",
   "app/static/img/cappuccino.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f3e7dc\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M104 42c-6-8 6-12 0-20M120 38c-6-8 6-12 0-20M136 42c-6-8 6-12 0-20\" fill=\"none\" stroke=\"#c9b8a8\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"120.0\" cy=\"132\" rx=\"65.52\" ry=\"9\" fill=\"#fff\" stroke=\"#e2d6cb\" stroke-width=\"2\"/><path d=\"M158 86c22 0 22 30 0 30\" fill=\"none\" stroke=\"#4f8fbf\" stroke-width=\"7\"/><path d=\"M78 74h84l-6 52c-1 6-5 9-11 9h-50c-6 0-10-3-11-9z\" fill=\"#4f8fbf\"/><ellipse cx=\"120.0\" cy=\"74\" rx=\"42.0\" ry=\"9\" fill=\"#f4e9dd\"/><path d=\"M120 86c-8-10-20 0-10 7l10 7 10-7c10-7-2-17-10-7z\" fill=\"#a8744d\"/></svg>\n",
   "app/static/img/chai.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#e6f0e1\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M104 42c-6-8 6-12 0-20M120 38c-6-8 6-12 0-20M136 42c-6-8 6-12 0-20\" fill=\"none\" stroke=\"#c9b8a8\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"120.0\" cy=\"132\" rx=\"62.400000000000006\" ry=\"9\" fill=\"#fff\" stroke=\"#e2d6cb\" stroke-width=\"2\"/><path d=\"M156 88c22 0 22 28 0 28\" fill=\"none\" stroke=\"#b5532d\" stroke-width=\"7\"/><path d=\"M80 76h80l-6 50c-1 6-5 9-11 9h-46c-6 0-10-3-11-9z\" fill=\"#b5532d\"/><ellipse cx=\"120.0\" cy=\"76\" rx=\"40.0\" ry=\"9\" fill=\"#d6a676\"/><circle cx=\"168\" cy=\"140\" r=\"5\" fill=\"#8b5a2b\"/><path d=\"M58 138l22-8\" stroke=\"#8b5a2b\" stroke-width=\"6\" stroke-linecap=\"round\"/><circle cx=\"182\" cy=\"132\" r=\"3\" fill=\"#8b5a2b\"/></svg>\n",
   "app/static/img/croissant.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f8ecd2\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M54 116c10-34 42-54 66-54s56 20 66 54c-14 6-28-2-34-12-10 8-22 12-32 12s-22-4-32-12c-6 10-20 18-34 12z\" fill=\"#e0a346\"/><path d=\"M92 78c6 10 8 22 6 34M120 64v48M148 78c-6 10-8 22-6 34\" stroke=\"#b97a26\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\"/></svg>\n",
   "app/static/img/espresso.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f3e7dc\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M104 42c-6-8 6-12 0-20M120 38c-6-8 6-12 0-20M136 42c-6-8 6-12 0-20\" fill=\"none\" stroke=\"#c9b8a8\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"120.0\" cy=\"128\" rx=\"43.68\" ry=\"9\" fill=\"#fff\" stroke=\"#e2d6cb\" stroke-width=\"2\"/><path d=\"M144 94c22 0 22 18 0 18\" fill=\"none\" stroke=\"#fff\" stroke-width=\"7\"/><path d=\"M92 82h56l-6 40c-1 6-5 9-11 9h-22c-6 0-10-3-11-9z\" fill=\"#fff\" stroke=\"#e2d6cb\" stroke-width=\"2\"/><ellipse cx=\"120.0\" cy=\"82\" rx=\"28.0\" ry=\"9\" fill=\"#7a4a2a\"/><ellipse cx=\"120\" cy=\"82\" rx=\"22\" ry=\"5\" fill=\"#c8894e\" opacity=\".8\"/></svg>\n",
   "app/static/img/flatwhite.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f3e7dc\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><ellipse cx=\"120.0\" cy=\"134\" rx=\"59.28\" ry=\"9\" fill=\"#fff\" stroke=\"#e2d6cb\" stroke-width=\"2\"/><path d=\"M154 96c22 0 22 22 0 22\" fill=\"none\" stroke=\"#2f6f5e\" stroke-width=\"7\"/><path d=\"M82 84h76l-6 44c-1 6-5 9-11 9h-42c-6 0-10-3-11-9z\" fill=\"#2f6f5e\"/><ellipse cx=\"120.0\" cy=\"84\" rx=\"38.0\" ry=\"9\" fill=\"#e8d3bc\"/><path d=\"M120 76c-14 8 0 18 0 18s14-10 0-18z\" fill=\"#fff\" opacity=\".85\"/></svg>\n",
   "app/static/img/greentea.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#e6f0e1\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M80 86h80l-8 48c-1 6-5 9-11 9h-42c-6 0-10-3-11-9z\" fill=\"#fff\" stroke=\"#d5e3cf\" stroke-width=\"2\"/><ellipse cx=\"120\" cy=\"86\" rx=\"40\" ry=\"8\" fill=\"#a9c97a\"/><path d=\"M150 52c10 10 4 26-10 26 0-14 2-22 10-26z\" fill=\"#6fa64f\"/><path d=\"M150 52c-3 9-6 16-10 26\" stroke=\"#4d7f36\" stroke-width=\"2\" fill=\"none\"/></svg>\n",
   "app/static/img/icedtea.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#e6f0e1\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M92 36h56l-8 108c0 4-3 6-7 6h-26c-4 0-7-2-7-6z\" fill=\"#fff\" stroke=\"#d5e3cf\" stroke-width=\"2\"/><path d=\"M95 66h50l-6 78c0 4-3 6-7 6h-24c-4 0-7-2-7-6z\" fill=\"#d98e2b\" opacity=\".85\"/><rect x=\"104\" y=\"80\" width=\"14\" height=\"14\" rx=\"3\" fill=\"#fff\" opacity=\".7\"/><rect x=\"122\" y=\"96\" width=\"14\" height=\"14\" rx=\"3\" fill=\"#fff\" opacity=\".7\"/><circle cx=\"146\" cy=\"48\" r=\"16\" fill=\"#f4d03f\"/><circle cx=\"146\" cy=\"48\" r=\"11\" fill=\"#fbe57d\"/><path d=\"M110 20l8 46\" stroke=\"#5aa469\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>\n",
   "app/static/img/latte.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f3e7dc\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M96 40h48l-6 104c0 4-3 6-7 6h-22c-4 0-7-2-7-6z\" fill=\"#fff\" stroke=\"#e2d6cb\" stroke-width=\"2\"/><path d=\"M98 86h44l-2 30h-40z\" fill=\"#c69a72\"/><path d=\"M99 116h42l-2 28c0 4-3 6-7 6h-24c-4 0-7-2-7-6z\" fill=\"#7a4a2a\"/><path d=\"M97 54h46l-1 32h-44z\" fill=\"#f4e9dd\"/><path d=\"M128 18l-8 40\" stroke=\"#d9534f\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>\n",
   "app/static/img/muffin.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f8ecd2\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M82 98h76l-10 46h-56z\" fill=\"#d9a066\"/><path d=\"M90 98l4 46M106 98l2 46M122 98v46M138 98l-2 46M152 98l-4 46\" stroke=\"#b97f45\" stroke-width=\"2\"/><path d=\"M76 100c0-28 20-44 44-44s44 16 44 44z\" fill=\"#e8b27a\"/><circle cx=\"102\" cy=\"78\" r=\"6\" fill=\"#4a3a8f\"/><circle cx=\"126\" cy=\"70\" r=\"6\" fill=\"#4a3a8f\"/><circle cx=\"142\" cy=\"86\" r=\"6\" fill=\"#4a3a8f\"/><circle cx=\"114\" cy=\"90\" r=\"5\" fill=\"#4a3a8f\"/></svg>\n",
   "app/static/img/toast.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 240 180\" role=\"img\" aria-hidden=\"true\"><rect width=\"240\" height=\"180\" fill=\"#f8ecd2\"/><ellipse cx=\"120\" cy=\"150\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".07\"/><path d=\"M70 70c0-18 18-22 30-14 12-10 34-8 34 10 10 2 10 14 2 18v54H72V84c-8-4-8-14-2-14z\" fill=\"#e6b26b\"/><path d=\"M80 82h48v50H80z\" fill=\"#f7dcaa\"/><path d=\"M118 78c0-16 18-20 28-12 10-8 30-6 30 8 8 2 8 12 2 16v52h-58V90c-6-4-6-12-2-12z\" fill=\"#d99a4e\"/><path d=\"M128 92h42v46h-42z\" fill=\"#f4d29a\"/><rect x=\"138\" y=\"102\" width=\"20\" height=\"12\" rx=\"3\" fill=\"#fff3b0\"/></svg>\n",
   "app/static/index.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Nimbus Café · order for delivery</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n  <script src=\"motion.js\" defer></script>\n  <script src=\"app.js\" defer></script>\n</head>\n<body>\n  <header class=\"bar\">\n    <div class=\"wrap bar-row\">\n      <span class=\"logo\">Nimbus Café</span>\n      <span class=\"status\" id=\"status\">Checking the kitchen…</span>\n    </div>\n  </header>\n  <main class=\"wrap\">\n    <section class=\"hero\">\n      <h1>Coffee, tea and fresh bakes, delivered.</h1>\n      <p>Delivery in 20–25 minutes · 20% tax included at checkout</p>\n    </section>\n    <nav class=\"tabs\" id=\"tabs\" aria-label=\"Menu categories\"></nav>\n    <div class=\"layout\">\n      <section class=\"grid\" id=\"menu\" aria-label=\"Menu\"></section>\n      <div class=\"scrim\" id=\"scrim\" hidden></div>\n      <aside class=\"basket\" id=\"basket\" aria-label=\"Your basket\">\n        <div class=\"grip\" id=\"grip\" aria-hidden=\"true\"></div>\n        <h2 tabindex=\"-1\">Your basket</h2>\n        <ul class=\"lines\" id=\"lines\"></ul>\n        <p class=\"empty\" id=\"empty\">Add something from the menu.</p>\n        <label class=\"place\">Deliver to\n          <select id=\"deliver\"></select>\n        </label>\n        <dl class=\"sums\">\n          <dt>Subtotal</dt><dd id=\"subtotal\">0.00</dd>\n          <dt>Tax (20%)</dt><dd id=\"tax\">0.00</dd>\n          <dt class=\"big\">Total</dt><dd class=\"big\" id=\"total\">0.00</dd>\n        </dl>\n        <button type=\"button\" id=\"place\" disabled>Place order</button>\n        <p class=\"message\" id=\"message\" role=\"status\"></p>\n      </aside>\n    </div>\n    <section class=\"recent\">\n      <h2>Recent orders</h2>\n      <ol class=\"orders\" id=\"orders\"></ol>\n    </section>\n  </main>\n  <button type=\"button\" class=\"jump\" id=\"jump\" hidden></button>\n  <footer class=\"wrap foot\">A practice app for DevOps Nimbus. Not a real café: nothing is delivered and every order is made up.</footer>\n</body>\n</html>\n",
   "app/static/motion.js": "// Springs for the café page: motion that starts from where things are and how fast they move,\n// so it can be grabbed or redirected at any moment. With reduced motion it jumps to the end.\n\"use strict\";\n\nconst Motion = (() => {\n  const reduced = matchMedia(\"(prefers-reduced-motion: reduce)\");\n\n  // damping 1 settles without overshoot; below 1 it bounces. response: seconds to get there.\n  function spring({ from, to, velocity = 0, damping = 1, response = 0.4, frame, rest }) {\n    if (reduced.matches) { frame(to, 0); rest?.(); return () => {}; }\n    const stiffness = (2 * Math.PI / response) ** 2, friction = (4 * Math.PI * damping) / response;\n    let x = from, v = velocity, last = performance.now(), id = 0;\n    const step = (now) => {\n      const dt = Math.min((now - last) / 1000, 1 / 30);\n      last = now;\n      v += (-stiffness * (x - to) - friction * v) * dt;\n      x += v * dt;\n      if (Math.abs(x - to) < 0.3 && Math.abs(v) < 8) { x = to; v = 0; }\n      frame(x, v);\n      if (x === to) rest?.(); else id = requestAnimationFrame(step);\n    };\n    id = requestAnimationFrame(step);\n    return () => cancelAnimationFrame(id);\n  }\n\n  // Where a flick would come to rest (Apple's projection, deceleration 0.998).\n  const project = (velocity, rate = 0.998) => (velocity / 1000) * rate / (1 - rate);\n\n  // Past an edge the element follows less and less: resistance, not a wall.\n  const rubberband = (over, size, c = 0.55) => (over * size * c) / (size + c * Math.abs(over));\n\n  // A quick, critically damped pop: a count or a button confirms it heard the tap.\n  function pop(el, amount = 0.14) {\n    let stop = () => {};\n    stop = spring({ from: 1 + amount, to: 1, velocity: 0, damping: 0.6, response: 0.32, frame: (s) => { el.style.transform = `scale(${s})`; }, rest: () => { el.style.transform = \"\"; } });\n    return stop;\n  }\n\n  return { spring, project, rubberband, pop, reduced };\n})();\n",
   "app/static/style.css": ":root { --ink: #1d1d1f; --muted: #6e6e73; --line: #ece6df; --accent: #b4532a; --accent-soft: #fbeee6; --ok: #1f8a43; --bad: #c62828; --bg: #fbf8f4; --card: #fff; color-scheme: light dark; }\n@media (prefers-color-scheme: dark) {\n  :root { --ink: #f5f5f7; --muted: #a1a1a6; --line: #2c2a28; --accent: #e07a4f; --accent-soft: #3a2519; --ok: #4cd07d; --bad: #ff6b6b; --bg: #141210; --card: #1d1b19; }\n}\n* { box-sizing: border-box; }\nbody { margin: 0; font: 16px/1.5 -apple-system, \"Segoe UI\", Roboto, sans-serif; color: var(--ink); background: var(--bg); }\n.wrap { max-width: 1120px; margin: 0 auto; padding: 0 20px; }\n.bar { position: sticky; top: 0; z-index: 2; background: color-mix(in srgb, var(--bg) 88%, transparent); border-bottom: 1px solid var(--line); backdrop-filter: blur(12px); }\n.bar-row { display: flex; justify-content: space-between; align-items: center; height: 60px; }\n.logo { font-weight: 700; font-size: 1.2rem; color: var(--accent); }\n.status { font-size: .9rem; color: var(--muted); }\n.status.ok::before { content: \"● \"; color: var(--ok); }\n.status.bad { color: var(--bad); }\n.hero h1 { font-size: clamp(1.8rem, 4vw, 2.6rem); line-height: 1.08; letter-spacing: -.025em; margin: 32px 0 6px; font-optical-sizing: auto; }\n.hero p { color: var(--muted); margin: 0 0 20px; }\n.tabs { position: relative; display: inline-flex; gap: 4px; padding: 4px; margin-bottom: 18px; background: var(--card); border: 1px solid var(--line); border-radius: 999px; }\n.tab-light { position: absolute; top: 4px; bottom: 4px; left: 0; border-radius: 999px; background: var(--ink); will-change: transform, width; }\n.tab { position: relative; font: inherit; font-size: .92rem; border: 0; background: none; color: var(--ink); border-radius: 999px; padding: 6px 16px; cursor: pointer; transition: color .2s; }\n.tab[aria-pressed=\"true\"] { color: var(--bg); }\n.layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 24px; align-items: start; }\n.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }\n.card { background: var(--card); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; }\n.card img { width: 100%; height: auto; aspect-ratio: 4 / 3; }\n.card-body { padding: 12px 14px 0; flex: 1; }\n.card h3 { font-size: 1rem; margin: 0 0 2px; }\n.desc { color: var(--muted); font-size: .88rem; margin: 0; }\n.card-foot { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px 14px; }\n.price { font-weight: 600; font-variant-numeric: tabular-nums; }\n.add { font: inherit; font-weight: 600; font-size: .9rem; background: var(--accent-soft); color: var(--accent); border: 0; border-radius: 999px; padding: 7px 16px; cursor: pointer; }\n.stepper { display: flex; align-items: center; gap: 8px; }\n.stepper button { width: 32px; height: 32px; border-radius: 50%; border: 0; background: var(--accent); color: #fff; font-size: 1rem; cursor: pointer; }\n.count { min-width: 16px; text-align: center; font-weight: 600; }\n.basket { position: sticky; top: 76px; background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 18px; }\n.basket h2, .recent h2 { font-size: 1.05rem; margin: 0 0 10px; }\n.lines { list-style: none; margin: 0; padding: 0; }\n.lines li { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: .92rem; }\n.empty { color: var(--muted); font-size: .92rem; margin: 6px 0; }\n.place { display: grid; gap: 4px; font-size: .85rem; color: var(--muted); margin: 14px 0; }\n.place select { font: inherit; color: var(--ink); padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); }\n.sums { font-variant-numeric: tabular-nums; display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; margin: 0 0 14px; font-size: .92rem; }\n.sums dd { margin: 0; text-align: right; }\n.sums .big { font-weight: 700; font-size: 1.05rem; }\n#place { width: 100%; font: inherit; font-weight: 600; background: var(--accent); color: #fff; border: 0; border-radius: 999px; padding: 12px; cursor: pointer; }\n#place:disabled { opacity: .45; cursor: default; }\n.message { font-size: .9rem; margin: 10px 0 0; min-height: 1.4em; }\n.message.ok { color: var(--ok); }\n.message.bad { color: var(--bad); }\n.recent { margin: 36px 0 0; }\n.orders { list-style: none; margin: 0; padding: 0; background: var(--card); border: 1px solid var(--line); border-radius: 16px; }\n.orders li { display: grid; grid-template-columns: 48px 1fr auto auto; gap: 12px; padding: 10px 16px; border-top: 1px solid var(--line); font-size: .92rem; }\n.orders li:first-child { border-top: 0; }\n.muted { color: var(--muted); }\n.foot { color: var(--muted); font-size: .85rem; padding-top: 32px; padding-bottom: 40px; }\n/* Instant feedback on press (the spring pop follows the tap). */\nbutton { -webkit-tap-highlight-color: transparent; touch-action: manipulation; }\n.add:active, .stepper button:active, #place:active, .tab:active, .jump:active { transform: scale(.94); transition: transform 90ms ease-out; }\n.card { transition: transform 120ms ease-out; }\n.card:has(button:active) { transform: scale(.985); }\n.dot { position: fixed; left: 0; top: 0; width: 14px; height: 14px; border-radius: 50%; background: var(--accent); z-index: 5; pointer-events: none; will-change: transform; }\n.grip, .scrim { display: none; }\n.jump { display: none; }\n@media (max-width: 860px) {\n  .layout { grid-template-columns: 1fr; }\n  .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }\n  .card-body { padding: 10px 12px 0; }\n  .card h3 { font-size: .95rem; }\n  .desc { font-size: .82rem; }\n  .card-foot { padding: 10px 12px 12px; gap: 6px; flex-wrap: wrap; }\n  .stepper button { width: 30px; height: 30px; }\n  .jump:not([hidden]) { display: block; position: fixed; left: 16px; right: 16px; bottom: 16px; z-index: 2; text-align: center; background: var(--accent); color: #fff; font: inherit; font-weight: 600; border: 0; padding: 14px; border-radius: 999px; box-shadow: 0 8px 24px rgba(0, 0, 0, .18); }\n  .foot { padding-bottom: 96px; }\n  .basket { position: fixed; left: 0; right: 0; bottom: 0; top: auto; z-index: 4; border-radius: 22px 22px 0 0; max-height: 80vh; overflow: auto; padding: 8px 20px 28px; transform: translateY(110%); visibility: hidden; will-change: transform; box-shadow: 0 -12px 40px rgba(0, 0, 0, .18); }\n  .basket.sheet-live { visibility: visible; }\n  .grip { display: block; width: 100%; height: 28px; cursor: grab; touch-action: none; position: relative; }\n  .grip::after { content: \"\"; position: absolute; left: 50%; top: 10px; width: 40px; height: 5px; margin-left: -20px; border-radius: 3px; background: var(--line); }\n  .scrim:not([hidden]) { display: block; position: fixed; inset: 0; z-index: 3; background: #000; opacity: 0; }\n  .orders li { grid-template-columns: 40px 1fr auto; }\n  .orders li .muted { display: none; }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .add:active, .stepper button:active, #place:active, .tab:active, .jump:active, .card:has(button:active) { transform: none; }\n}\n",
   "app/test_app.py": "import unittest\nfrom decimal import Decimal\n\nimport app\n\nMENU = {\"espresso\": Decimal(\"2.80\"), \"cappuccino\": Decimal(\"3.60\"), \"croissant\": Decimal(\"2.60\")}\n\n\nclass PriceOrder(unittest.TestCase):\n    def test_one_item(self):\n        self.assertEqual(app.price_order(MENU, {\"espresso\": 1}), Decimal(\"3.36\"))\n\n    def test_quantities_count(self):\n        self.assertEqual(app.price_order(MENU, {\"cappuccino\": 2, \"croissant\": 1}), Decimal(\"11.76\"))\n\n    def test_unknown_item(self):\n        with self.assertRaises(ValueError):\n            app.price_order(MENU, {\"pizza\": 1})\n\n    def test_bad_quantities(self):\n        for q in (0, -1, 51, \"2\", 1.5, True):\n            with self.subTest(q=q), self.assertRaises(ValueError):\n                app.price_order(MENU, {\"espresso\": q})\n\n    def test_empty_order(self):\n        with self.assertRaises(ValueError):\n            app.price_order(MENU, {})\n\n\nclass Page(unittest.TestCase):\n    def test_page_and_pictures_are_served(self):\n        self.assertIn(\"/\", app.STATIC)\n        self.assertIn(\"/img/cappuccino.svg\", app.STATIC)\n\n    def test_nothing_outside_static(self):\n        self.assertNotIn(\"/../app.py\", app.STATIC)\n        self.assertFalse(any(path.endswith(\".py\") for path in app.STATIC))\n\n\nif __name__ == \"__main__\":\n    unittest.main()\n",
   "chart/cafe/Chart.yaml": "apiVersion: v2\nname: cafe\ndescription: Nimbus Café, a practice app, with its PostgreSQL database.\ntype: application\nversion: 0.1.0\nappVersion: \"1.0\"\n",
   "chart/cafe/files/init.sql": "-- Nimbus Café: the menu and the orders. Practice data only.\nCREATE TABLE menu (\n  name        text PRIMARY KEY,\n  category    text NOT NULL,\n  label       text NOT NULL,\n  description text NOT NULL,\n  price       numeric(6, 2) NOT NULL CHECK (price > 0),\n  position    int NOT NULL\n);\n\nCREATE TABLE orders (\n  id         serial PRIMARY KEY,\n  items      jsonb NOT NULL,\n  deliver_to text NOT NULL,\n  total      numeric(8, 2) NOT NULL,\n  created_at timestamptz NOT NULL DEFAULT now()\n);\n\nINSERT INTO menu (name, category, label, description, price, position) VALUES\n  ('espresso',   'Coffee', 'Espresso',          'A short, strong shot with golden crema.',          2.80, 1),\n  ('cappuccino', 'Coffee', 'Cappuccino',        'Espresso, steamed milk and a deep cap of foam.',   3.60, 2),\n  ('latte',      'Coffee', 'Caffè latte',       'Espresso with plenty of silky steamed milk.',      3.90, 3),\n  ('flatwhite',  'Coffee', 'Flat white',        'A double shot with thin, velvety milk.',           3.70, 4),\n  ('americano',  'Coffee', 'Americano',         'Espresso lengthened with hot water.',              3.00, 5),\n  ('chai',       'Tea',    'Masala chai',       'Black tea simmered with milk and warm spices.',    3.40, 6),\n  ('greentea',   'Tea',    'Green tea',         'Light, grassy and calming.',                       3.00, 7),\n  ('breakfast',  'Tea',    'Breakfast tea',     'A strong black tea, with milk if you like.',       2.90, 8),\n  ('icedtea',    'Tea',    'Iced lemon tea',    'Cold-brewed black tea with lemon and ice.',        3.20, 9),\n  ('croissant',  'Bakery', 'Butter croissant',  'Flaky, golden and baked this morning.',            2.60, 10),\n  ('muffin',     'Bakery', 'Blueberry muffin',  'Soft, with whole blueberries.',                    2.90, 11),\n  ('cake',       'Bakery', 'Lemon cake',        'A moist slice with lemon icing.',                  4.25, 12),\n  ('toast',      'Bakery', 'Toast and butter',  'Two thick slices, toasted.',                       2.00, 13);\n",
   "chart/cafe/templates/NOTES.txt": "Nimbus Café is installed as {{ .Release.Name }} in namespace {{ .Release.Namespace }}.\n\nReach it from this machine:\n  kubectl -n {{ .Release.Namespace }} port-forward service/{{ .Release.Name }} 8080:{{ .Values.service.port }}\n  curl http://localhost:8080/api/health\n",
   "chart/cafe/templates/app.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{ .Release.Name }}\n  labels:\n    app: {{ .Release.Name }}\nspec:\n  replicas: {{ .Values.replicas }}\n  selector:\n    matchLabels:\n      app: {{ .Release.Name }}\n  template:\n    metadata:\n      labels:\n        app: {{ .Release.Name }}\n    spec:\n      securityContext:\n        runAsNonRoot: true\n      containers:\n        - name: cafe\n          image: \"{{ .Values.image.repository }}:{{ .Values.image.tag }}\"\n          ports:\n            - containerPort: 8080\n          env:\n            - name: DB_PASSWORD\n              valueFrom:\n                secretKeyRef:\n                  name: {{ .Release.Name }}-db\n                  key: password\n            - name: DATABASE_URL\n              value: postgresql://cafe:$(DB_PASSWORD)@{{ .Release.Name }}-db:5432/cafe\n            - name: TAX_RATE\n              value: {{ .Values.taxRate | quote }}\n          readinessProbe:\n            httpGet:\n              path: /api/health\n              port: 8080\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{ .Release.Name }}\nspec:\n  type: {{ .Values.service.type }}\n  selector:\n    app: {{ .Release.Name }}\n  ports:\n    - port: {{ .Values.service.port }}\n      targetPort: 8080\n",
   "chart/cafe/templates/db.yaml": "apiVersion: v1\nkind: Secret\nmetadata:\n  name: {{ .Release.Name }}-db\nstringData:\n  password: {{ .Values.database.password | quote }}\n---\napiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: {{ .Release.Name }}-db-init\ndata:\n  init.sql: |\n    {{- .Files.Get \"files/init.sql\" | nindent 4 }}\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata:\n  name: {{ .Release.Name }}-db\nspec:\n  serviceName: {{ .Release.Name }}-db\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{ .Release.Name }}-db\n  template:\n    metadata:\n      labels:\n        app: {{ .Release.Name }}-db\n    spec:\n      containers:\n        - name: postgres\n          image: postgres:16-alpine\n          ports:\n            - containerPort: 5432\n          env:\n            - name: POSTGRES_USER\n              value: cafe\n            - name: POSTGRES_DB\n              value: cafe\n            - name: POSTGRES_PASSWORD\n              valueFrom:\n                secretKeyRef:\n                  name: {{ .Release.Name }}-db\n                  key: password\n            - name: PGDATA\n              value: /var/lib/postgresql/data/pgdata\n          volumeMounts:\n            - name: data\n              mountPath: /var/lib/postgresql/data\n            - name: init\n              mountPath: /docker-entrypoint-initdb.d\n      volumes:\n        - name: init\n          configMap:\n            name: {{ .Release.Name }}-db-init\n  volumeClaimTemplates:\n    - metadata:\n        name: data\n      spec:\n        accessModes: [\"ReadWriteOnce\"]\n        resources:\n          requests:\n            storage: {{ .Values.database.storage }}\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{ .Release.Name }}-db\nspec:\n  selector:\n    app: {{ .Release.Name }}-db\n  ports:\n    - port: 5432\n",
   "chart/cafe/values.yaml": "# The café's image: the one you pushed to the local registry.\nimage:\n  repository: localhost:5001/cafe\n  tag: \"1.0\"\n\nreplicas: 2\n\nservice:\n  type: ClusterIP\n  port: 80\n\n# Practice only: in real work, a password comes from a secret store, not a values file.\ndatabase:\n  password: practice-only\n  storage: 1Gi\n\ntaxRate: \"0.20\"\n",
   "db/init.sql": "-- Nimbus Café: the menu and the orders. Practice data only.\nCREATE TABLE menu (\n  name        text PRIMARY KEY,\n  category    text NOT NULL,\n  label       text NOT NULL,\n  description text NOT NULL,\n  price       numeric(6, 2) NOT NULL CHECK (price > 0),\n  position    int NOT NULL\n);\n\nCREATE TABLE orders (\n  id         serial PRIMARY KEY,\n  items      jsonb NOT NULL,\n  deliver_to text NOT NULL,\n  total      numeric(8, 2) NOT NULL,\n  created_at timestamptz NOT NULL DEFAULT now()\n);\n\nINSERT INTO menu (name, category, label, description, price, position) VALUES\n  ('espresso',   'Coffee', 'Espresso',          'A short, strong shot with golden crema.',          2.80, 1),\n  ('cappuccino', 'Coffee', 'Cappuccino',        'Espresso, steamed milk and a deep cap of foam.',   3.60, 2),\n  ('latte',      'Coffee', 'Caffè latte',       'Espresso with plenty of silky steamed milk.',      3.90, 3),\n  ('flatwhite',  'Coffee', 'Flat white',        'A double shot with thin, velvety milk.',           3.70, 4),\n  ('americano',  'Coffee', 'Americano',         'Espresso lengthened with hot water.',              3.00, 5),\n  ('chai',       'Tea',    'Masala chai',       'Black tea simmered with milk and warm spices.',    3.40, 6),\n  ('greentea',   'Tea',    'Green tea',         'Light, grassy and calming.',                       3.00, 7),\n  ('breakfast',  'Tea',    'Breakfast tea',     'A strong black tea, with milk if you like.',       2.90, 8),\n  ('icedtea',    'Tea',    'Iced lemon tea',    'Cold-brewed black tea with lemon and ice.',        3.20, 9),\n  ('croissant',  'Bakery', 'Butter croissant',  'Flaky, golden and baked this morning.',            2.60, 10),\n  ('muffin',     'Bakery', 'Blueberry muffin',  'Soft, with whole blueberries.',                    2.90, 11),\n  ('cake',       'Bakery', 'Lemon cake',        'A moist slice with lemon icing.',                  4.25, 12),\n  ('toast',      'Bakery', 'Toast and butter',  'Two thick slices, toasted.',                       2.00, 13);\n",
   "kind-config.yaml": "# A one-node kind cluster that takes ports 80 and 443 from this machine for an Ingress controller.\nkind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n  - role: control-plane\n    kubeadmConfigPatches:\n      - |\n        kind: InitConfiguration\n        nodeRegistration:\n          kubeletExtraArgs:\n            node-labels: \"ingress-ready=true\"\n    extraPortMappings:\n      - containerPort: 80\n        hostPort: 80\n        protocol: TCP\n      - containerPort: 443\n        hostPort: 443\n        protocol: TCP\ncontainerdConfigPatches:\n  - |-\n    [plugins.\"io.containerd.grpc.v1.cri\".registry]\n      config_path = \"/etc/containerd/certs.d\"\n"
  },
  "solutions": {
   "Dockerfile": "FROM python:3.12-slim\n\nWORKDIR /app\nCOPY app/requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY app/ .\n\nENV PORT=8080\nEXPOSE 8080\nUSER 10001\n\nCMD [\"python3\", \"app.py\"]\n",
   "compose.yaml": "# Nimbus Café on one machine: the app from the registry and its database.\nservices:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_USER: cafe\n      POSTGRES_PASSWORD: practice-only\n      POSTGRES_DB: cafe\n    volumes:\n      - cafe-data:/var/lib/postgresql/data\n      - ./db/init.sql:/docker-entrypoint-initdb.d/init.sql:ro\n    healthcheck:\n      test: [\"CMD\", \"pg_isready\", \"-U\", \"cafe\", \"-d\", \"cafe\"]\n      interval: 2s\n      retries: 15\n\n  app:\n    image: localhost:5001/cafe:1.0\n    environment:\n      DATABASE_URL: postgresql://cafe:practice-only@db:5432/cafe\n    ports:\n      - \"8081:8080\"\n    depends_on:\n      db:\n        condition: service_healthy\n\nvolumes:\n  cafe-data:\n",
   "k8s/app.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: cafe\n  namespace: cafe\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: cafe\n  template:\n    metadata:\n      labels:\n        app: cafe\n    spec:\n      securityContext:\n        runAsNonRoot: true\n      containers:\n        - name: cafe\n          image: localhost:5001/cafe:1.0\n          ports:\n            - containerPort: 8080\n          env:\n            - name: DB_PASSWORD\n              valueFrom:\n                secretKeyRef:\n                  name: cafe-db\n                  key: password\n            - name: DATABASE_URL\n              value: postgresql://cafe:$(DB_PASSWORD)@db:5432/cafe\n          readinessProbe:\n            httpGet:\n              path: /api/health\n              port: 8080\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: cafe\n  namespace: cafe\nspec:\n  selector:\n    app: cafe\n  ports:\n    - port: 80\n      targetPort: 8080\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: cafe-nodeport\n  namespace: cafe\nspec:\n  type: NodePort\n  selector:\n    app: cafe\n  ports:\n    - port: 80\n      targetPort: 8080\n      nodePort: 30080\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: cafe-lb\n  namespace: cafe\nspec:\n  type: LoadBalancer\n  selector:\n    app: cafe\n  ports:\n    - port: 80\n      targetPort: 8080\n",
   "k8s/db.yaml": "apiVersion: v1\nkind: Secret\nmetadata:\n  name: cafe-db\n  namespace: cafe\nstringData:\n  password: practice-only\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata:\n  name: db\n  namespace: cafe\nspec:\n  serviceName: db\n  replicas: 1\n  selector:\n    matchLabels:\n      app: db\n  template:\n    metadata:\n      labels:\n        app: db\n    spec:\n      containers:\n        - name: postgres\n          image: postgres:16-alpine\n          ports:\n            - containerPort: 5432\n          env:\n            - name: POSTGRES_USER\n              value: cafe\n            - name: POSTGRES_DB\n              value: cafe\n            - name: POSTGRES_PASSWORD\n              valueFrom:\n                secretKeyRef:\n                  name: cafe-db\n                  key: password\n            - name: PGDATA\n              value: /var/lib/postgresql/data/pgdata\n          volumeMounts:\n            - name: data\n              mountPath: /var/lib/postgresql/data\n            - name: init\n              mountPath: /docker-entrypoint-initdb.d\n      volumes:\n        - name: init\n          configMap:\n            name: cafe-db-init\n  volumeClaimTemplates:\n    - metadata:\n        name: data\n      spec:\n        accessModes: [\"ReadWriteOnce\"]\n        resources:\n          requests:\n            storage: 1Gi\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: db\n  namespace: cafe\nspec:\n  selector:\n    app: db\n  ports:\n    - port: 5432\n",
   "k8s/ingress.yaml": "apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: cafe\n  namespace: cafe\nspec:\n  ingressClassName: nginx\n  rules:\n    - host: cafe.local\n      http:\n        paths:\n          - path: /\n            pathType: Prefix\n            backend:\n              service:\n                name: cafe\n                port:\n                  number: 80\n"
  }
 },
 "notes": {
  "id": "notes",
  "name": "Nimbus Notes",
  "stack": "Node.js + Redis",
  "stop": "Notes",
  "blurb": "A small API that keeps notes in Redis. A different language and a different data store, deployed the same way.",
  "probe": "/api/notes",
  "expect": "[",
  "asks": [
   "Get the notes API's code from https://git.nimbus.local/notes.git and go into its folder. README.md tells you what it needs.",
   "In the notes folder, write a Dockerfile, build it as notes:1.0, and have it run as a user that is not root.",
   "Run a registry on localhost:5001, push the image there as localhost:5001/notes:1.0, remove your local copy and pull it back from the registry.",
   "Start Redis and the API from localhost:5001/notes:1.0 as two containers on a network you create, the API published on a port of this machine.",
   "Write compose.yaml for the API and its Redis, with a volume for the data, start both with Docker Compose and check the API answers.",
   "Create a kind cluster from kind-config.yaml and a namespace. Write the Deployment and Service files for the API and its Redis. Apply them, and get every Pod Ready.",
   "Install the nginx Ingress controller from its Helm chart, then install the app's own chart (chart/notes) as a release in a namespace of its own.",
   "Write an Ingress so that nginx sends http://notes.local to the app, then make notes.local lead to this machine.",
   "Reach it through each kind of Service, with curl: its ClusterIP from a test Pod inside the cluster, kubectl port-forward, a NodePort on the node's IP, a LoadBalancer's external IP, and http://notes.local through the Ingress. Then open it in the browser."
  ],
  "how": [
   [
    [
     "Copy the repository, with its history.",
     "cd ~ && git clone https://git.nimbus.local/notes.git"
    ],
    [
     "Go into it and look around.",
     "cd ~/notes && ls"
    ],
    [
     "Read what the app needs to run.",
     "cat README.md"
    ]
   ],
   [
    {
     "file": "Dockerfile",
     "why": "The recipe for the image: a Node.js base, the packages installed from the lock file, the app's code, a user that is not root (by number), and the command that starts it. nano Dockerfile opens the editor."
    },
    [
     "Build the image from the folder you are in.",
     "docker build -t notes:1.0 ."
    ],
    [
     "See it among your images.",
     "docker images"
    ]
   ],
   [
    [
     "Run a registry of your own, on port 5001 of this machine. (Once is enough: every app shares it.)",
     "docker run -d -p 127.0.0.1:5001:5000 --name registry registry:2"
    ],
    [
     "An image goes to the registry its name points at, so give it that name.",
     "docker tag notes:1.0 localhost:5001/notes:1.0"
    ],
    [
     "Push it.",
     "docker push localhost:5001/notes:1.0"
    ],
    [
     "Remove your local copy, to prove the next step really comes from the registry.",
     "docker rmi localhost:5001/notes:1.0"
    ],
    [
     "Pull it back.",
     "docker pull localhost:5001/notes:1.0"
    ]
   ],
   [
    [
     "Containers find each other by name only on a network you create.",
     "docker network create notes-net"
    ],
    [
     "Redis, with a volume for its data.",
     "docker run -d --name redis --network notes-net -v notes-data:/data redis:7-alpine"
    ],
    [
     "The API, from the registry image, told where Redis is, on port 8280 of this machine.",
     "docker run -d --name notes --network notes-net -p 8280:3000 -e REDIS_URL=redis://redis:6379 localhost:5001/notes:1.0"
    ],
    [
     "Check both are up, then ask the API.",
     "docker ps"
    ],
    [
     "It should say Redis is ok.",
     "curl -s localhost:8280/api/health"
    ],
    [
     "Add a note, and read it back.",
     "curl -s -X POST localhost:8280/api/notes -d '{\"text\": \"Order oat milk\"}' && curl -s localhost:8280/api/notes"
    ],
    [
     "Tidy up before the next step.",
     "docker rm -f notes redis"
    ]
   ],
   [
    {
     "file": "compose.yaml",
     "why": "The same two containers, written down: Redis with its volume, and the API told where Redis is."
    },
    [
     "Start both.",
     "docker compose up -d"
    ],
    [
     "See them, then ask the API (this file publishes it on 8281).",
     "docker compose ps"
    ],
    [
     "It should say Redis is ok.",
     "curl -s localhost:8281/api/health"
    ],
    [
     "Stop and remove them; the volume keeps the data.",
     "docker compose down"
    ]
   ],
   [
    [
     "A local cluster whose node takes ports 80 and 443, for the Ingress later. (Once is enough: every app shares it.)",
     "kind create cluster --name nimbus --config kind-config.yaml"
    ],
    [
     "Let the cluster reach your registry: put it on kind's network.",
     "docker network connect kind registry"
    ],
    [
     "Inside the node, localhost:5001 is the node itself. Make the folder for its registry settings.",
     "docker exec nimbus-control-plane mkdir -p /etc/containerd/certs.d/localhost:5001"
    ],
    [
     "And tell it that localhost:5001 means the registry container.",
     "docker exec nimbus-control-plane sh -c 'printf \"[host.\\\"http://registry:5000\\\"]\\n\" > /etc/containerd/certs.d/localhost:5001/hosts.toml'"
    ],
    [
     "A namespace keeps the app's objects together.",
     "kubectl create namespace notes"
    ],
    {
     "file": "k8s/redis.yaml",
     "why": "Redis: a Deployment of one Pod, and a Service called redis."
    },
    {
     "file": "k8s/notes.yaml",
     "why": "The API: a Deployment of two Pods from the registry image, and three Services for the last step (ClusterIP, NodePort, LoadBalancer)."
    },
    [
     "Send both files to the cluster.",
     "kubectl apply -f k8s/redis.yaml -f k8s/notes.yaml"
    ],
    [
     "Every Pod should become 1/1 Running.",
     "kubectl -n notes get pods,svc"
    ]
   ],
   [
    [
     "Tell Helm where the nginx Ingress controller's chart lives.",
     "helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx"
    ],
    [
     "Install the controller, on the node's ports 80 and 443. (Once is enough: every app shares it.)",
     "helm install ingress-nginx ingress-nginx/ingress-nginx -n ingress-nginx --create-namespace --set controller.hostPort.enabled=true --set controller.service.type=NodePort"
    ],
    [
     "Read what the app's chart lets you set.",
     "cat chart/notes/values.yaml"
    ],
    [
     "Install the chart as a release, in a namespace of its own.",
     "helm install notes ./chart/notes -n notes-helm --create-namespace"
    ],
    [
     "See the releases.",
     "helm list -A"
    ]
   ],
   [
    {
     "file": "k8s/ingress.yaml",
     "why": "A rule for nginx: requests for the host notes.local go to the Service notes on port 80."
    },
    [
     "Apply it.",
     "kubectl apply -f k8s/ingress.yaml"
    ],
    [
     "Make the name notes.local lead to this machine.",
     "echo '127.0.0.1 notes.local' | sudo tee -a /etc/hosts"
    ],
    [
     "Ask the app by its URL.",
     "curl -s http://notes.local/api/health"
    ]
   ],
   [
    [
     "ClusterIP: only from inside the cluster, so ask from a throwaway Pod.",
     "kubectl run test --rm -i --image=curlimages/curl -n notes -- curl -s http://notes/api/health"
    ],
    [
     "port-forward: a tunnel from this machine to the Service.",
     "kubectl -n notes port-forward svc/notes 8290:80"
    ],
    [
     "Ask through the tunnel.",
     "curl -s localhost:8290/api/health"
    ],
    [
     "NodePort: find the node's address (INTERNAL-IP).",
     "kubectl get nodes -o wide"
    ],
    [
     "Ask the node on the Service's node port.",
     "curl -s http://172.18.0.2:30082/api/health"
    ],
    [
     "LoadBalancer: on kind nothing hands out external IPs until this runs. (Once is enough.)",
     "cloud-provider-kind"
    ],
    [
     "Its EXTERNAL-IP is no longer <pending>.",
     "kubectl -n notes get svc notes-lb"
    ],
    [
     "Ask that address.",
     "curl -s http://$(kubectl -n notes get svc notes-lb -o jsonpath='{.status.loadBalancer.ingress[0].ip}')/api/health"
    ],
    [
     "Ingress: by URL.",
     "curl -s http://notes.local/api/health"
    ],
    [
     "And see it as a visitor would.",
     "open http://notes.local"
    ]
   ]
  ],
  "files": {
   ".dockerignore": ".git\nnode_modules\nchart\nk8s\nREADME.md\n",
   ".gitignore": "node_modules/\n",
   "README.md": "# Nimbus Notes\n\nA small API for practice: it keeps short notes in Redis and serves one page that says what it\ndoes. Written in Node.js (`server.js`), with one package, `redis`. Not a real service: every\nnote is made up.\n\n## The app\n\n| | |\n| --- | --- |\n| Runs with | `node server.js`, on Node.js 20 or newer |\n| Packages | `package.json` and `package-lock.json`: install them with `npm ci --omit=dev` |\n| Listens on | port `3000` (or `$PORT`) |\n| Redis | `REDIS_URL`, such as `redis://HOST:6379` |\n| Health | `GET /api/health` answers `{\"status\":\"ok\",\"redis\":\"ok\"}` |\n| API | `GET /api/notes`, and `POST /api/notes` with `{\"text\": \"...\"}` |\n\nIn the official `node` images the user `node` has the number 1000. Kubernetes can only check\n\"not root\" for a number, so use `USER 1000` in the Dockerfile.\n\n## Redis\n\nRedis 7 (`redis:7-alpine`), with no password: fine for practice on your own machine, never for\nreal data. It keeps its data in `/data`; put that on a volume if the notes should outlive the\ncontainer.\n\n## Kubernetes\n\n- `kind-config.yaml` creates a local cluster whose node takes ports 80 and 443 from your\n  machine, so an Ingress controller can serve on them:\n  `kind create cluster --name nimbus --config kind-config.yaml`.\n- The cluster pulls `localhost:5001/...` from the registry container once two things are true.\n  The registry is on kind's network: `docker network connect kind registry`. And the node knows\n  that `localhost:5001` means that container (kind's local-registry guide):\n\n  ```bash\n  docker exec nimbus-control-plane mkdir -p /etc/containerd/certs.d/localhost:5001\n  docker exec nimbus-control-plane sh -c 'printf \"[host.\\\"http://registry:5000\\\"]\\n\" > /etc/containerd/certs.d/localhost:5001/hosts.toml'\n  ```\n\n- `chart/notes` is a Helm chart for the API and its Redis. Read `values.yaml` first.\n- The nginx Ingress controller comes from its own chart, `ingress-nginx` in the repository\n  `https://kubernetes.github.io/ingress-nginx`. On kind, give it the node's ports with\n  `--set controller.hostPort.enabled=true --set controller.service.type=NodePort`.\n- A `LoadBalancer` Service stays `<pending>` on kind until `cloud-provider-kind` is running.\n",
   "chart/notes/Chart.yaml": "apiVersion: v2\nname: notes\ndescription: Nimbus Notes, a practice API, with its Redis.\ntype: application\nversion: 0.1.0\nappVersion: \"1.0\"\n",
   "chart/notes/templates/NOTES.txt": "Nimbus Notes is installed as {{ .Release.Name }} in namespace {{ .Release.Namespace }}.\n\nReach it from this machine:\n  kubectl -n {{ .Release.Namespace }} port-forward service/{{ .Release.Name }} 8280:{{ .Values.service.port }}\n  curl http://localhost:8280/api/health\n",
   "chart/notes/templates/notes.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{ .Release.Name }}\nspec:\n  replicas: {{ .Values.replicas }}\n  selector:\n    matchLabels:\n      app: {{ .Release.Name }}\n  template:\n    metadata:\n      labels:\n        app: {{ .Release.Name }}\n    spec:\n      securityContext:\n        runAsNonRoot: true\n      containers:\n        - name: notes\n          image: \"{{ .Values.image.repository }}:{{ .Values.image.tag }}\"\n          ports:\n            - containerPort: 3000\n          env:\n            - name: REDIS_URL\n              value: redis://{{ .Release.Name }}-redis:6379\n          readinessProbe:\n            httpGet:\n              path: /api/health\n              port: 3000\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{ .Release.Name }}\nspec:\n  type: {{ .Values.service.type }}\n  selector:\n    app: {{ .Release.Name }}\n  ports:\n    - port: {{ .Values.service.port }}\n      targetPort: 3000\n",
   "chart/notes/templates/redis.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{ .Release.Name }}-redis\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: {{ .Release.Name }}-redis\n  template:\n    metadata:\n      labels:\n        app: {{ .Release.Name }}-redis\n    spec:\n      containers:\n        - name: redis\n          image: redis:7-alpine\n          ports:\n            - containerPort: 6379\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{ .Release.Name }}-redis\nspec:\n  selector:\n    app: {{ .Release.Name }}-redis\n  ports:\n    - port: 6379\n",
   "chart/notes/values.yaml": "# The API's image: the one you pushed to the local registry.\nimage:\n  repository: localhost:5001/notes\n  tag: \"1.0\"\n\nreplicas: 2\n\nservice:\n  type: ClusterIP\n  port: 80\n",
   "kind-config.yaml": "# A one-node kind cluster that takes ports 80 and 443 from this machine for an Ingress controller.\nkind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n  - role: control-plane\n    kubeadmConfigPatches:\n      - |\n        kind: InitConfiguration\n        nodeRegistration:\n          kubeletExtraArgs:\n            node-labels: \"ingress-ready=true\"\n    extraPortMappings:\n      - containerPort: 80\n        hostPort: 80\n        protocol: TCP\n      - containerPort: 443\n        hostPort: 443\n        protocol: TCP\ncontainerdConfigPatches:\n  - |-\n    [plugins.\"io.containerd.grpc.v1.cri\".registry]\n      config_path = \"/etc/containerd/certs.d\"\n",
   "package-lock.json": "{\n  \"name\": \"nimbus-notes\",\n  \"version\": \"1.0.0\",\n  \"lockfileVersion\": 3,\n  \"requires\": true,\n  \"packages\": {\n    \"\": {\n      \"name\": \"nimbus-notes\",\n      \"version\": \"1.0.0\",\n      \"dependencies\": {\n        \"redis\": \"4.7.0\"\n      },\n      \"engines\": {\n        \"node\": \">=20\"\n      }\n    },\n    \"node_modules/@redis/bloom\": {\n      \"version\": \"1.2.0\",\n      \"resolved\": \"https://registry.npmjs.org/@redis/bloom/-/bloom-1.2.0.tgz\",\n      \"integrity\": \"sha512-HG2DFjYKbpNmVXsa0keLHp/3leGJz1mjh09f2RLGGLQZzSHpkmZWuwJbAvo3QcRY8p80m5+ZdXZdYOSBLlp7Cg==\",\n      \"license\": \"MIT\",\n      \"peerDependencies\": {\n        \"@redis/client\": \"^1.0.0\"\n      }\n    },\n    \"node_modules/@redis/client\": {\n      \"version\": \"1.6.0\",\n      \"resolved\": \"https://registry.npmjs.org/@redis/client/-/client-1.6.0.tgz\",\n      \"integrity\": \"sha512-aR0uffYI700OEEH4gYnitAnv3vzVGXCFvYfdpu/CJKvk4pHfLPEy/JSZyrpQ+15WhXe1yJRXLtfQ84s4mEXnPg==\",\n      \"license\": \"MIT\",\n      \"dependencies\": {\n        \"cluster-key-slot\": \"1.1.2\",\n        \"generic-pool\": \"3.9.0\",\n        \"yallist\": \"4.0.0\"\n      },\n      \"engines\": {\n        \"node\": \">=14\"\n      }\n    },\n    \"node_modules/@redis/graph\": {\n      \"version\": \"1.1.1\",\n      \"resolved\": \"https://registry.npmjs.org/@redis/graph/-/graph-1.1.1.tgz\",\n      \"integrity\": \"sha512-FEMTcTHZozZciLRl6GiiIB4zGm5z5F3F6a6FZCyrfxdKOhFlGkiAqlexWMBzCi4DcRoyiOsuLfW+cjlGWyExOw==\",\n      \"license\": \"MIT\",\n      \"peerDependencies\": {\n        \"@redis/client\": \"^1.0.0\"\n      }\n    },\n    \"node_modules/@redis/json\": {\n      \"version\": \"1.0.7\",\n      \"resolved\": \"https://registry.npmjs.org/@redis/json/-/json-1.0.7.tgz\",\n      \"integrity\": \"sha512-6UyXfjVaTBTJtKNG4/9Z8PSpKE6XgSyEb8iwaqDcy+uKrd/DGYHTWkUdnQDyzm727V7p21WUMhsqz5oy65kPcQ==\",\n      \"license\": \"MIT\",\n      \"peerDependencies\": {\n        \"@redis/client\": \"^1.0.0\"\n      }\n    },\n    \"node_modules/@redis/search\": {\n      \"version\": \"1.2.0\",\n      \"resolved\": \"https://registry.npmjs.org/@redis/search/-/search-1.2.0.tgz\",\n      \"integrity\": \"sha512-tYoDBbtqOVigEDMAcTGsRlMycIIjwMCgD8eR2t0NANeQmgK/lvxNAvYyb6bZDD4frHRhIHkJu2TBRvB0ERkOmw==\",\n      \"license\": \"MIT\",\n      \"peerDependencies\": {\n        \"@redis/client\": \"^1.0.0\"\n      }\n    },\n    \"node_modules/@redis/time-series\": {\n      \"version\": \"1.1.0\",\n      \"resolved\": \"https://registry.npmjs.org/@redis/time-series/-/time-series-1.1.0.tgz\",\n      \"integrity\": \"sha512-c1Q99M5ljsIuc4YdaCwfUEXsofakb9c8+Zse2qxTadu8TalLXuAESzLvFAvNVbkmSlvlzIQOLpBCmWI9wTOt+g==\",\n      \"license\": \"MIT\",\n      \"peerDependencies\": {\n        \"@redis/client\": \"^1.0.0\"\n      }\n    },\n    \"node_modules/cluster-key-slot\": {\n      \"version\": \"1.1.2\",\n      \"resolved\": \"https://registry.npmjs.org/cluster-key-slot/-/cluster-key-slot-1.1.2.tgz\",\n      \"integrity\": \"sha512-RMr0FhtfXemyinomL4hrWcYJxmX6deFdCxpJzhDttxgO1+bcCnkk+9drydLVDmAMG7NE6aN/fl4F7ucU/90gAA==\",\n      \"license\": \"Apache-2.0\",\n      \"engines\": {\n        \"node\": \">=0.10.0\"\n      }\n    },\n    \"node_modules/generic-pool\": {\n      \"version\": \"3.9.0\",\n      \"resolved\": \"https://registry.npmjs.org/generic-pool/-/generic-pool-3.9.0.tgz\",\n      \"integrity\": \"sha512-hymDOu5B53XvN4QT9dBmZxPX4CWhBPPLguTZ9MMFeFa/Kg0xWVfylOVNlJji/E7yTZWFd/q9GO5TxDLq156D7g==\",\n      \"license\": \"MIT\",\n      \"engines\": {\n        \"node\": \">= 4\"\n      }\n    },\n    \"node_modules/redis\": {\n      \"version\": \"4.7.0\",\n      \"resolved\": \"https://registry.npmjs.org/redis/-/redis-4.7.0.tgz\",\n      \"integrity\": \"sha512-zvmkHEAdGMn+hMRXuMBtu4Vo5P6rHQjLoHftu+lBqq8ZTA3RCVC/WzD790bkKKiNFp7d5/9PcSD19fJyyRvOdQ==\",\n      \"license\": \"MIT\",\n      \"workspaces\": [\n        \"./packages/*\"\n      ],\n      \"dependencies\": {\n        \"@redis/bloom\": \"1.2.0\",\n        \"@redis/client\": \"1.6.0\",\n        \"@redis/graph\": \"1.1.1\",\n        \"@redis/json\": \"1.0.7\",\n        \"@redis/search\": \"1.2.0\",\n        \"@redis/time-series\": \"1.1.0\"\n      }\n    },\n    \"node_modules/yallist\": {\n      \"version\": \"4.0.0\",\n      \"resolved\": \"https://registry.npmjs.org/yallist/-/yallist-4.0.0.tgz\",\n      \"integrity\": \"sha512-3wdGidZyq5PB084XLES5TpOSRA3wjXAlIWMhum2kRcv/41Sn2emQ0dycQW4uZXLejwKvg6EsvbdlVL+FYEct7A==\",\n      \"license\": \"ISC\"\n    }\n  }\n}\n",
   "package.json": "{\n  \"name\": \"nimbus-notes\",\n  \"version\": \"1.0.0\",\n  \"description\": \"Nimbus Notes: a small practice API that keeps notes in Redis.\",\n  \"private\": true,\n  \"main\": \"server.js\",\n  \"scripts\": {\n    \"start\": \"node server.js\"\n  },\n  \"engines\": {\n    \"node\": \">=20\"\n  },\n  \"dependencies\": {\n    \"redis\": \"4.7.0\"\n  }\n}\n",
   "public/index.html": "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Nimbus Notes</title>\n</head>\n<body>\n  <h1>Nimbus Notes</h1>\n  <p>A small practice API that keeps notes in Redis.</p>\n  <ul>\n    <li><code>GET /api/health</code> says whether Redis is reachable.</li>\n    <li><code>GET /api/notes</code> lists the notes, newest first.</li>\n    <li><code>POST /api/notes</code> with <code>{\"text\": \"...\"}</code> adds one.</li>\n  </ul>\n</body>\n</html>\n",
   "server.js": "// Nimbus Notes: a small practice API that keeps notes in Redis, and one page to see it working.\n// Not a real service: every note is made up, and nothing here asks for personal data.\n\"use strict\";\n\nconst fs = require(\"node:fs\");\nconst http = require(\"node:http\");\nconst path = require(\"node:path\");\nconst { createClient } = require(\"redis\");\n\nconst PORT = Number(process.env.PORT || 3000);\nconst REDIS_URL = process.env.REDIS_URL || \"redis://localhost:6379\";\nconst MAX_NOTE = 200;\nconst PAGE = fs.readFileSync(path.join(__dirname, \"public\", \"index.html\"));\nconst SECURITY = {\n  \"Content-Security-Policy\": \"default-src 'self'; frame-ancestors 'none'\",\n  \"X-Content-Type-Options\": \"nosniff\",\n  \"Referrer-Policy\": \"no-referrer\",\n};\n\nconst redis = createClient({ url: REDIS_URL, socket: { connectTimeout: 3000, reconnectStrategy: (tries) => Math.min(tries * 200, 2000) } });\nredis.on(\"error\", (error) => console.error(`redis: ${error.message}`));\nredis.connect().catch(() => {}); // the client keeps retrying; requests answer 503 until it is ready\n\nfunction reply(res, status, body, type = \"application/json\") {\n  const data = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));\n  res.writeHead(status, { \"Content-Type\": type, \"Content-Length\": data.length, ...SECURITY });\n  res.end(data);\n}\n\nfunction readBody(req) {\n  return new Promise((resolve, reject) => {\n    let size = 0;\n    const chunks = [];\n    req.on(\"data\", (chunk) => {\n      size += chunk.length;\n      if (size > 10_000) { reject(new Error(\"too large\")); req.destroy(); } else chunks.push(chunk);\n    });\n    req.on(\"end\", () => resolve(Buffer.concat(chunks).toString()));\n    req.on(\"error\", reject);\n  });\n}\n\nasync function handle(req, res) {\n  const url = new URL(req.url, \"http://localhost\");\n  if (req.method === \"GET\" && url.pathname === \"/\") return reply(res, 200, PAGE, \"text/html; charset=utf-8\");\n  if (!redis.isReady) return reply(res, 503, { status: \"degraded\", redis: \"unreachable\" });\n  if (req.method === \"GET\" && url.pathname === \"/api/health\") {\n    await redis.ping();\n    return reply(res, 200, { status: \"ok\", redis: \"ok\" });\n  }\n  if (req.method === \"GET\" && url.pathname === \"/api/notes\") {\n    const notes = await redis.lRange(\"notes\", 0, 49);\n    return reply(res, 200, notes.map((note) => JSON.parse(note)));\n  }\n  if (req.method === \"POST\" && url.pathname === \"/api/notes\") {\n    let text;\n    try { text = JSON.parse(await readBody(req)).text; } catch { text = null; }\n    if (typeof text !== \"string\" || !text.trim() || text.length > MAX_NOTE) return reply(res, 400, { error: `text must be 1 to ${MAX_NOTE} characters` });\n    const note = { id: await redis.incr(\"notes:next\"), text: text.trim() };\n    await redis.lPush(\"notes\", JSON.stringify(note));\n    return reply(res, 201, note);\n  }\n  return reply(res, 404, { error: \"not found\" });\n}\n\nhttp.createServer((req, res) => {\n  handle(req, res).catch((error) => {\n    console.error(`${req.method} ${req.url}: ${error.message}`);\n    if (!res.headersSent) reply(res, 503, { status: \"degraded\", redis: \"unreachable\" });\n  });\n}).listen(PORT, () => console.log(`Nimbus Notes on :${PORT}`));\n"
  },
  "solutions": {
   "Dockerfile": "FROM node:22-alpine\n\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci --omit=dev\nCOPY . .\n\nENV PORT=3000\nEXPOSE 3000\nUSER 1000\n\nCMD [\"node\", \"server.js\"]\n",
   "compose.yaml": "# Nimbus Notes on one machine: the API from the registry and its Redis.\nservices:\n  redis:\n    image: redis:7-alpine\n    volumes:\n      - notes-data:/data\n\n  api:\n    image: localhost:5001/notes:1.0\n    environment:\n      REDIS_URL: redis://redis:6379\n    ports:\n      - \"8281:3000\"\n    depends_on:\n      - redis\n\nvolumes:\n  notes-data:\n",
   "k8s/ingress.yaml": "apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: notes\n  namespace: notes\nspec:\n  ingressClassName: nginx\n  rules:\n    - host: notes.local\n      http:\n        paths:\n          - path: /\n            pathType: Prefix\n            backend:\n              service:\n                name: notes\n                port:\n                  number: 80\n",
   "k8s/notes.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: notes\n  namespace: notes\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: notes\n  template:\n    metadata:\n      labels:\n        app: notes\n    spec:\n      securityContext:\n        runAsNonRoot: true\n      containers:\n        - name: notes\n          image: localhost:5001/notes:1.0\n          ports:\n            - containerPort: 3000\n          env:\n            - name: REDIS_URL\n              value: redis://redis:6379\n          readinessProbe:\n            httpGet:\n              path: /api/health\n              port: 3000\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: notes\n  namespace: notes\nspec:\n  selector:\n    app: notes\n  ports:\n    - port: 80\n      targetPort: 3000\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: notes-nodeport\n  namespace: notes\nspec:\n  type: NodePort\n  selector:\n    app: notes\n  ports:\n    - port: 80\n      targetPort: 3000\n      nodePort: 30082\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: notes-lb\n  namespace: notes\nspec:\n  type: LoadBalancer\n  selector:\n    app: notes\n  ports:\n    - port: 80\n      targetPort: 3000\n",
   "k8s/redis.yaml": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: redis\n  namespace: notes\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: redis\n  template:\n    metadata:\n      labels:\n        app: redis\n    spec:\n      containers:\n        - name: redis\n          image: redis:7-alpine\n          ports:\n            - containerPort: 6379\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: redis\n  namespace: notes\nspec:\n  selector:\n    app: redis\n  ports:\n    - port: 6379\n"
  }
 }
};
})(typeof window !== "undefined" ? window : globalThis);
