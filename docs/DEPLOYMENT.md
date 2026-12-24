# CampusOne CMS — End-to-End Deployment Guide (Git → AWS)

Step-by-step guide to deploy **CampusOne College Management System** (MERN: React/Vite client + Express/Node 20 API + MongoDB) from your local Git repository to AWS.

---

## Architecture Overview

Recommended production setup (**EC2 + Nginx + PM2 + MongoDB Atlas**):

```mermaid
flowchart LR
    Dev["Local Git (cms)"] -->|git push| GH["GitHub Repository"]
    GH -->|SSH / GitHub Actions| EC2["AWS EC2 (Ubuntu 22.04/24.04)"]
    User["Users / Browser"] -->|HTTPS :443| Route53["Domain / Route 53"]
    Route53 --> Nginx["Nginx + Certbot SSL"]
    Nginx -->|"/ (static SPA)"| Dist["client/dist"]
    Nginx -->|"/api & /uploads"| API["Express API (PM2 :5000)"]
    API --> Mongo["MongoDB Atlas (or Docker mongo:7)"]
    API --> Disk["EBS Volume (server/uploads)"]
    Razorpay["Razorpay Webhooks"] -->|"POST /api/v1/payments/webhook"| Nginx
```

### Alternative AWS Architectures

| Option | Frontend | Backend | Database | Best For |
| --- | --- | --- | --- | --- |
| **Option A (Walked through below)** | `client/dist` via Nginx on EC2 | Node/PM2 on EC2 | MongoDB Atlas | Lowest cost, simplest setup, full control |
| **Option B (Docker on EC2)** | Nginx container serving `client/dist` | `server/Dockerfile` container | MongoDB Atlas or `mongo:7` container | Reproducible container deploys |
| **Option C (Managed / Serverless-style)** | **S3 + CloudFront** | **ECS Fargate (via ECR)** or **App Runner** | MongoDB Atlas / DocumentDB | Auto-scaling & zero server patching |

---

## Project-Specific Gotchas (Read Before Deploying)

These details come directly from this repository:

1. **Env file location:** [server/src/config/env.js](../server/src/config/env.js) loads `.env` from `server/.env` or `server/src/.env` (not the repo root `.env`, unless injected by Docker/systemd/AWS).
2. **Default secrets must be overridden:** `env.js` has dev fallbacks (`dev_access_secret_change_me`, `dev_refresh_secret_change_me`, `dev_webhook_secret_123`). Always set strong random values in production.
3. **CORS:** [server/src/app.js](../server/src/app.js) allows `[env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173']` with `credentials: true`. Set `CLIENT_URL` to your exact HTTPS frontend URL with **no trailing slash** (e.g., `https://cms.yourdomain.com`).
4. **Reverse proxy already enabled:** `app.set('trust proxy', 1)` is already configured in `server/src/app.js` for Nginx/ALB rate-limiting and client IPs.
5. **Health check endpoint:** `GET /health` returns HTTP `200` with `{ "status": "ok", ... }`.
6. **File uploads are local disk right now:** Uploads are written to `server/uploads/` and served from `/uploads`. The `S3_BUCKET`, `S3_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY` keys in [.env.example](../.env.example) are placeholders and are **not** wired into `server/src/` yet. Persist `server/uploads/` on EBS (or mount a volume in Docker) until S3 storage is implemented.
7. **Relative CSV export URL:** `client/src/api/services.js` uses a relative path `/api/v1/attendance/class/...`. Serving the frontend and API on the **same domain via Nginx** (proxying `/api` and `/uploads` to port `5000`) ensures both `VITE_API_URL` and relative URLs work cleanly.
8. **`client/Dockerfile` is dev-only:** It runs `vite --host 0.0.0.0`. For production Docker builds, use a multi-stage Dockerfile with Nginx (example in [Step 11](#step-11-optional-production-docker--aws-ecr)).
9. **Payment webhooks:** `POST /api/v1/payments/webhook` captures `req.rawBody` for signature verification. Set `PAYMENT_GATEWAY=razorpay` along with live/test Razorpay keys when going live.
10. **Demo seed accounts:** `npm run seed` creates accounts with the public password `Password@123`. Do **not** leave demo accounts active in a real production deployment.
11. **Node.js version:** The Dockerfiles target **Node 20** (`node:20-alpine`). Use Node 20 LTS on AWS.

---

## Step 1: Verify Build & Tests Locally

From the project root (`C:\Users\Admin\OneDrive\Desktop\cms`):

```powershell
# Confirm tests and production client build pass
npm test
npm run build
```

Verify `.gitignore` excludes secrets and generated files (already configured in [.gitignore](../.gitignore)):
- `.env`, `server/.env`, `client/.env`
- `node_modules/`, `client/node_modules/`, `server/node_modules/`
- `client/dist/`
- `server/uploads/*` (keeps `!server/uploads/.gitkeep`)

---

## Step 2: Push Repository to GitHub

1. **Create an empty repository on GitHub** (e.g., `campusone-cms`, Private recommended). Do **not** add a README or `.gitignore` on GitHub since this repo already has them.

2. **Check your branch and uncommitted changes** (currently there is no Git remote configured, and work is on `feat/homeroom-cms`):

   ```powershell
   git status
   git branch -a
   ```

3. **Review and commit your changes** (double-check no `.env` or secret files appear in `git status`):

   ```powershell
   git add .
   git status
   git commit -m "Prepare CampusOne CMS for production deployment"
   ```

4. **Merge into `main` (recommended production branch):**

   ```powershell
   git checkout main
   git merge feat/homeroom-cms
   ```

5. **Add the GitHub remote and push:**

   ```powershell
   git remote add origin https://github.com/<YOUR_ORG_OR_USER>/campusone-cms.git
   git push -u origin main
   ```

   *(If you use SSH instead of HTTPS: `git@github.com:<YOUR_ORG_OR_USER>/campusone-cms.git`.)*

---

## Step 3: Set Up Production Database (MongoDB Atlas)

MongoDB Atlas (managed MongoDB) avoids managing database backups, replication, and security patches on EC2.

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a cluster (M0 Free for testing, M10+ for production; pick the **same AWS region** as your EC2 instance, e.g., `ap-south-1` Mumbai).
2. **Database Access:** Create a dedicated DB user (e.g., `campusone_app`) with a strong random password and **Read and write to any database** (or scoped to `college_cms`).
3. **Network Access:** Add your EC2 instance's **Elastic IP** (from Step 4) with `/32` CIDR (e.g., `203.0.113.10/32`). Avoid leaving `0.0.0.0/0` open in production.
4. **Connection String:** Click **Connect → Drivers → Node.js** and copy the URI:
   ```
   mongodb+srv://campusone_app:<URL_ENCODED_PASSWORD>@<CLUSTER>.mongodb.net/college_cms?retryWrites=true&w=majority
   ```
   Save this for `MONGO_URI` in Step 6.

*(Alternatively, you can run `mongo:7` in Docker on EC2 using a persistent volume, as in `docker-compose.yml`, and set up automated `mongodump` backups to S3.)*

---

## Step 4: Launch AWS EC2 Instance

1. Open **AWS Console → EC2 → Launch instance**.
2. **Name:** `campusone-cms-prod`
3. **OS Image:** Ubuntu Server 24.04 LTS (or 22.04 LTS), 64-bit (x86).
4. **Instance type:** `t3.small` (recommended minimum, 2 GB RAM) or `t3.micro` for light testing (add a 2 GB swap file if using `t3.micro` so `vite build` doesn't run out of memory).
5. **Key pair:** Create a new `.pem` key pair (e.g., `campusone-key.pem`) and store it safely.
6. **Network / Security Group inbound rules:**

   | Type | Port | Source | Purpose |
   | --- | --- | --- | --- |
   | SSH | `22` | **My IP** | Server administration |
   | HTTP | `80` | `0.0.0.0/0` | Web + Let's Encrypt validation |
   | HTTPS | `443` | `0.0.0.0/0` | Encrypted web/API traffic |

   *(Do **not** expose port `5000` or `27017` publicly — Nginx handles external traffic.)*

7. **Storage:** 20–30 GB `gp3` EBS volume (adjust based on expected `server/uploads` growth).
8. **Allocate & Attach an Elastic IP:**
   - Go to **EC2 → Network & Security → Elastic IPs → Allocate Elastic IP address**.
   - **Associate** it with your `campusone-cms-prod` instance so the IP never changes on reboot.
   - Add this Elastic IP to **MongoDB Atlas Network Access** (Step 3).

---

## Step 5: Configure the EC2 Server & Clone from GitHub

1. **SSH into the server** (PowerShell):

   ```powershell
   ssh -i C:\path\to\campusone-key.pem ubuntu@<ELASTIC_IP>
   ```

2. **Update packages and install essentials (Node 20 LTS, Nginx, Git, PM2):**

   ```bash
   sudo apt update && sudo apt upgrade -y
   sudo apt install -y git nginx curl build-essential

   # Install Node.js 20 LTS
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt install -y nodejs
   node -v   # should show v20.x.x
   npm -v

   # Install PM2 process manager globally
   sudo npm install -g pm2
   ```

3. *(Optional, for `t3.micro` / low-RAM instances)* **Add 2 GB swap:**

   ```bash
   sudo fallocate -l 2G /swapfile
   sudo chmod 600 /swapfile
   sudo mkswap /swapfile
   sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```

4. **Generate a read-only GitHub Deploy Key on EC2:**

   ```bash
   ssh-keygen -t ed25519 -C "ec2-campusone-deploy" -f ~/.ssh/id_ed25519 -N ""
   cat ~/.ssh/id_ed25519.pub
   ```

   Copy the printed public key and add it in **GitHub → Repo → Settings → Deploy keys → Add deploy key** (leave write access **unchecked**).

5. **Clone the repository:**

   ```bash
   sudo mkdir -p /var/www/campusone
   sudo chown -R ubuntu:ubuntu /var/www/campusone
   git clone git@github.com:<YOUR_ORG_OR_USER>/campusone-cms.git /var/www/campusone
   cd /var/www/campusone
   ```

---

## Step 6: Configure Production Environment Variables

Generate two strong JWT secrets and a webhook secret:

```bash
openssl rand -hex 32
openssl rand -hex 32
openssl rand -hex 24
```

Create **`/var/www/campusone/server/.env`** (remember: `server/src/config/env.js` reads `server/.env`):

```bash
nano /var/www/campusone/server/.env
```

Paste and replace all placeholders:

```env
NODE_ENV=production
PORT=5000
MONGO_URI=mongodb+srv://campusone_app:<URL_ENCODED_PASSWORD>@<CLUSTER>.mongodb.net/college_cms?retryWrites=true&w=majority
USE_IN_MEMORY_DB=false
AUTO_SEED_DEMO=false

# Strong unique secrets from openssl rand -hex 32
JWT_ACCESS_SECRET=<STRONG_RANDOM_ACCESS_SECRET>
JWT_REFRESH_SECRET=<STRONG_RANDOM_REFRESH_SECRET>
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d

# Must match exact browser origin (no trailing slash)
CLIENT_URL=https://cms.yourdomain.com

# Bcrypt hashing cost (default 12)
BCRYPT_ROUNDS=12

# SMTP (e.g., AWS SES SMTP credentials)
SMTP_HOST=email-smtp.ap-south-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=<SES_SMTP_USER>
SMTP_PASS=<SES_SMTP_PASS>
SMTP_FROM=noreply@yourdomain.com

# Payments (use "razorpay" for real checkout, "simulator" for staging only)
PAYMENT_GATEWAY=razorpay
RAZORPAY_KEY_ID=<RAZORPAY_KEY_ID>
RAZORPAY_KEY_SECRET=<RAZORPAY_KEY_SECRET>
RAZORPAY_WEBHOOK_SECRET=<STRONG_RANDOM_WEBHOOK_SECRET>
PAYMENT_CURRENCY=INR
RECEIPT_PREFIX=RCPT
INVOICE_PREFIX=INV

# Academic / Library policies
ATTENDANCE_THRESHOLD=75
LIBRARY_LOAN_DAYS=14
LIBRARY_MAX_BOOKS=3
LIBRARY_MAX_RENEWALS=1
LIBRARY_FINE_PER_DAY=2
LIBRARY_FINE_CAP=200
LIBRARY_RESERVATION_HOLD_HOURS=48
LIBRARY_BLOCK_FINES_ABOVE=100
```

Lock down file permissions:

```bash
chmod 600 /var/www/campusone/server/.env
mkdir -p /var/www/campusone/server/uploads
```

> **Note:** For AWS SES emails, verify your sender domain/email in the AWS SES console and move out of the SES sandbox before sending to external users.

---

## Step 7: Install Dependencies, Build Client & Start API

1. **Install production backend dependencies & build frontend:**

   ```bash
   cd /var/www/campusone
   npm --prefix server ci --omit=dev
   npm --prefix client ci
   VITE_API_URL=/api/v1 npm --prefix client run build
   ```

   *(Built static files are output to `/var/www/campusone/client/dist`.)*

2. **Start the backend with PM2 and enable auto-start on reboot:**

   ```bash
   cd /var/www/campusone/server
   pm2 start src/server.js --name campusone-api
   pm2 save
   pm2 startup
   ```

   Run the exact `sudo env PATH=...` command that `pm2 startup` prints.

3. **Verify the API locally on EC2:**

   ```bash
   curl -s http://127.0.0.1:5000/health
   # Expected: {"success":true,"message":"Healthy","data":{"status":"ok",...}}
   ```

---

## Step 8: Configure Nginx Reverse Proxy

Create `/etc/nginx/sites-available/campusone`:

```bash
sudo nano /etc/nginx/sites-available/campusone
```

```nginx
server {
    listen 80;
    server_name cms.yourdomain.com;

    # Increase if allowing larger assignment/CSV uploads
    client_max_body_size 15M;

    # React SPA static files
    root /var/www/campusone/client/dist;
    index index.html;

    # Backend API proxy
    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # Uploaded files
    location /uploads/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Health check
    location /health {
        proxy_pass http://127.0.0.1:5000/health;
    }

    # React Router SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable the site and reload Nginx:

```bash
sudo ln -s /etc/nginx/sites-available/campusone /etc/nginx/sites-enabled/campusone
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

---

## Step 9: Domain DNS & HTTPS (Let's Encrypt)

1. **Point your domain to the EC2 Elastic IP** (in Route 53 or your DNS registrar):
   - Record Type: `A`
   - Name: `cms` (or `@` for root domain)
   - Value: `<ELASTIC_IP>`
   - TTL: `300`

   Verify DNS propagation:
   ```bash
   nslookup cms.yourdomain.com
   ```

2. **Install Certbot and enable HTTPS:**

   ```bash
   sudo apt install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d cms.yourdomain.com --redirect
   ```

3. **Verify auto-renewal:**

   ```bash
   sudo certbot renew --dry-run
   ```

4. **Post-HTTPS verification:**
   - Open `https://cms.yourdomain.com` in a browser.
   - Check `https://cms.yourdomain.com/health`.
   - Confirm `CLIENT_URL` in `server/.env` matches `https://cms.yourdomain.com` exactly (restart with `pm2 restart campusone-api` if changed).
   - **Razorpay webhook (if enabled):** Configure the webhook URL in Razorpay Dashboard as:
     ```
     https://cms.yourdomain.com/api/v1/payments/webhook
     ```
     using the exact `RAZORPAY_WEBHOOK_SECRET` from `server/.env`.

5. **Initial Admin Account / Seeding:**
   - For **staging/demo only:**
     ```bash
     cd /var/www/campusone/server && npm run seed
     ```
   - For **production:** create your real Admin account (or run the seed script once, then immediately change all passwords and delete/disable unused demo users).

---

## Step 10: Automate Deploys with GitHub Actions (CI/CD)

1. Create a deployment SSH key pair on your local machine (or use a dedicated key):
   - Add the **public** key to `~/.ssh/authorized_keys` on EC2.
   - Add these **GitHub Repository Secrets** (**Settings → Secrets and variables → Actions**):
     - `EC2_HOST` — your Elastic IP or domain
     - `EC2_USER` — `ubuntu`
     - `EC2_SSH_KEY` — the **private** key contents

2. Create `.github/workflows/deploy.yml`:

   ```yaml
   name: CI & Deploy to AWS EC2

   on:
     push:
       branches: [main]

   jobs:
     test:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 20
         - run: npm --prefix server ci
         - run: npm --prefix client ci
         - run: npm --prefix server test
         - run: npm --prefix client test
         - run: VITE_API_URL=/api/v1 npm --prefix client run build

     deploy:
       needs: test
       runs-on: ubuntu-latest
       steps:
         - name: Deploy over SSH
           uses: appleboy/ssh-action@v1.0.3
           with:
             host: ${{ secrets.EC2_HOST }}
             username: ${{ secrets.EC2_USER }}
             key: ${{ secrets.EC2_SSH_KEY }}
             script: |
               set -e
               cd /var/www/campusone
               git pull origin main
               npm --prefix server ci --omit=dev
               npm --prefix client ci
               VITE_API_URL=/api/v1 npm --prefix client run build
               pm2 restart campusone-api
               curl -sf http://127.0.0.1:5000/health > /dev/null
               echo "Deployment succeeded"
   ```

---

## Step 11: Optional — Production Docker & AWS ECR

If you prefer containers instead of PM2:

1. **Add `.dockerignore` files** in `server/` and `client/`:
   ```gitignore
   node_modules
   .env
   dist
   uploads/*
   .git
   ```

2. **Use a production multi-stage Dockerfile for the client** (instead of the dev `vite` command in `client/Dockerfile`):
   ```dockerfile
   # client/Dockerfile.prod
   FROM node:20-alpine AS build
   WORKDIR /app
   COPY package*.json ./
   RUN npm ci
   COPY . .
   ARG VITE_API_URL=/api/v1
   ENV VITE_API_URL=$VITE_API_URL
   RUN npm run build

   FROM nginx:1.27-alpine
   COPY --from=build /app/dist /usr/share/nginx/html
   # Mount or COPY a production nginx.conf with SPA fallback and /api proxy
   EXPOSE 80
   ```

3. **Push images to AWS ECR** (if deploying to ECS Fargate / EC2 Docker):
   ```bash
   aws ecr get-login-password --region ap-south-1 | \
     docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com

   docker build -t campusone-server ./server
   docker tag campusone-server:latest <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/campusone-server:latest
   docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/campusone-server:latest
   ```

---

## Step 12: Operations, Backups & Rollback

### Common commands on EC2

```bash
pm2 status                    # Check process status
pm2 logs campusone-api        # Tail API logs
pm2 restart campusone-api     # Restart after env changes
sudo tail -f /var/log/nginx/error.log
```

### Backups
- **MongoDB Atlas:** Enable automated continuous/daily snapshots (M10+), or run a scheduled `mongodump` cron job uploading to an S3 bucket.
- **Uploaded files (`server/uploads`):** Enable **AWS EBS Snapshots** (Lifecycle Manager) or sync nightly to S3:
  ```bash
  aws s3 sync /var/www/campusone/server/uploads s3://<YOUR_BACKUP_BUCKET>/uploads/
  ```
- **Security:** Keep `server/.env` backed up safely in **AWS Secrets Manager** or **SSM Parameter Store** (never in Git).

### Quick Rollback

```bash
cd /var/www/campusone
git log -n 5 --oneline
git checkout <PREVIOUS_GOOD_COMMIT>
npm --prefix server ci --omit=dev
VITE_API_URL=/api/v1 npm --prefix client run build
pm2 restart campusone-api
```

### Production Security Checklist
- [ ] `NODE_ENV=production` and `AUTO_SEED_DEMO=false`
- [ ] Unique, strong `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`
- [ ] `CLIENT_URL` set to exact `https://` origin
- [ ] HTTPS enforced via Certbot / ACM; HTTP redirects to HTTPS
- [ ] Security Group exposes only `80`, `443`, and `22` (restricted to your IP)
- [ ] MongoDB Atlas Network Access restricted to EC2 Elastic IP `/32`
- [ ] Demo accounts removed or passwords rotated
- [ ] Backups configured for both MongoDB and `server/uploads`
