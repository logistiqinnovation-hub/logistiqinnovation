# Logistiq (logistiqinnovation) — CI/CD connect steps

**Kya ready hai:** 3 workflow files (`.github/workflows/`) + ek git patch. Main pe merge hote hi:
- `backend/` badla → install + syntax check → server pe deploy (pm2 `logistiq-backend`) → `/api/v1/health` check → fail ho to purana version wapas.
- `frontend/` badla → GitHub pe build (production URLs ke saath) → sirf `dist` server pe → nginx serve karega. **dist.zip wala haath ka kaam khatam.**

Repo mein abhi lagaya nahi hai (Claude ke paas is repo ka push access nahi). Team lagaye to:
```bash
git checkout -b add-cicd
git am 0001-Add-CI-CD-*.patch        # ya 3 files .github/workflows/ mein copy karo
git push origin add-cicd              # phir PR, lekin merge server steps ke BAAD
```

## 1. Confirm karo (server pe)
```bash
grep '^PORT' ~/logistiqbackend/.env     # 3000 nahi hai to deploy-backend.yml mein health_url ka port badlo
pm2 ls                                  # purani backend process ka naam note karo
node -v                                 # 20.19+ chahiye
```

## 2. GitHub secrets (repo → Settings → Secrets and variables → Actions)
| Secret | Value |
|---|---|
| `EC2_HOST` | server ka public IP / DNS |
| `EC2_USER` | `ubuntu` |
| `EC2_SSH_KEY` | naya deploy key (private) — banane ka tarika SETUP-GUIDE.md section 1 |
| `EC2_KNOWN_HOSTS` | `ssh-keyscan -H <server-ip>` ka output |

Security group mein port 22 GitHub Actions ke liye khula hona chahiye (abhi sirf EC2 Instance Connect use ho raha hai, to ye check karo).

## 3. Ek baar server shift (deploy se pehle, 10 min, chhota downtime)
```bash
mkdir -p ~/apps/logistiq-backend/shared ~/apps/logistiq-frontend
cp ~/logistiqbackend/.env ~/apps/logistiq-backend/shared/.env
cp -a ~/logistiqbackend/uploads ~/apps/logistiq-backend/shared/uploads   # uploaded files saath le jao
pm2 startup     # print hui command sudo se chalao (agar pehle nahi kiya)
```
Purani process port 3000 pakde rakhegi, isliye pehle usko roko (1-2 min downtime):
```bash
pm2 stop <purani-process-ka-naam>
```
Phir GitHub → Actions → "Deploy backend" → **Run workflow**. Pass ho gaya to:
```bash
pm2 delete <purani-process-ka-naam> && pm2 save
```
Fail hua to `pm2 start <purani-process-ka-naam>` se purana wapas chalu, aur Actions ka log dekho.

Phir "Deploy frontend" → Run workflow. Pass ho jaye to nginx mein frontend ka root badlo:
```
root /home/ubuntu/apps/logistiq-frontend/current/dist;
```
`sudo nginx -t && sudo systemctl reload nginx`, browser mein hard refresh karke check.

## 4. Rollback
`~/apps/logistiq-backend/rollback.sh` ya `~/apps/logistiq-frontend/rollback.sh` (frontend rollback ke baad sirf hard refresh).

## Baad mein (optional)
- `backend/dist.zip` aur `frontend/dist.zip` repo se hata sakte ho jab naya flow chal pade.
- Backend mein abhi tests nahi hain; check sirf syntax ka hai. Tests aayenge to `test_cmd` mein `npm test` daal dena.
