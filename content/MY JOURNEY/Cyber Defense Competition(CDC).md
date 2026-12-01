---
publish: true
title: "ICDC 2026: Linux defender, Team 22"
tags: [experience, cybersecurity, linux, blue-team]
date: 2026-02
updated: 2026-11-06
---

# ICDC 2026: Linux defender, Team 22

Back to [[index]] · See also [[ICDC 2026 - Preparation]] · [[Skills]] · [[Timeline]]

## In one sentence

I was Linux Defender B on Team 22 and was responsible for hardening and protecting the Management Backend server in a cyber defense competition, where a scoring engine kept checking that our services stayed up.

## How the competition works

In a defense competition the team's job is to keep its servers working **and** secure while attackers try to break in. The scoring engine checks each service on a schedule: on the scoreboard a working service scored 10 points and a failed one scored 0. So defending well means two things at the same time: lock things down, but never lock out the scoring checks or my own teammates.

## My server and role

- Role: Linux Defender B. My team's role list says databases, backups and file integrity; I also covered SSH, brute-force protection, auditing, kernel settings and malware scanning
- Server: Management Backend (Linux)
- Services that had to stay up: SSH (port 22) and the backend web application (port 5000)
- Console access in case I locked myself out: the Proxmox console

## What I did

| Area | What I did | Tool |
|---|---|---|
| SSH | Blocked root login, limited attempts to 3, disconnected idle users after 5 minutes, kept password login so the team could still get in | `sshd` config |
| Database | Made it reachable from the local machine only, set strong passwords, removed test databases and anonymous users | database config |
| File integrity | Took a baseline snapshot of the files and set up daily automatic checks, so any change gets flagged | AIDE |
| Brute force protection | Banned an IP for 1 hour after 3 failed SSH logins; the Green Team (simulated users) is not blocked because they do not fail logins | fail2ban |
| Security audit | Raised the Lynis hardening score from 64 to 70 while keeping the services up | Lynis |
| Network exposure | Checked that only the required ports (22 and 5000) were open and the database port was not exposed | port scan, firewall check |
| Backups | Daily automatic backups of the application code, the database and the config files into `/backup`, so I could restore quickly after an attack | cron + scripts |
| Kernel | Added basic protections against IP spoofing and redirects | `sysctl` |
| Malware scan | Installed a rootkit scanner and ran the first scan (clean) | rkhunter |

Fixes that came out of the Lynis audit:
- Added login warning banners
- Made new files start with safer default permissions
- Set passwords to expire every 90 days and blocked quick password reuse
- Disabled core dumps
- Restricted compiler access to root only

## Incident playbook I prepared

| Problem | My response |
|---|---|
| Website defaced | Restore the app from backup |
| Database deleted | Restore the database from backup |
| SSH under attack | fail2ban bans the attacker automatically |
| Files changed | AIDE alerts me |
| I am locked out | Use the Proxmox console |

Backup layout:

```text
/backup/
  app_backup_YYYYMMDD.tar.gz
  db_backup_YYYYMMDD.sql
```

## Key contributions

- Hardened a Linux management-backend server in a team cyber defense competition: disabled root SSH login, limited login attempts, and added fail2ban to block brute-force attacks.
- Deployed file integrity monitoring (AIDE) and a rootkit scanner (rkhunter), and raised the Lynis hardening score from 64 to 70.
- Set up daily automated backups of application code, database and configs, with a written restore plan for common attack scenarios.
- Worked in a team to keep scored services online while securing them.

## Skills shown

Linux administration · SSH hardening · intrusion prevention · file integrity monitoring · security auditing · backup and recovery · documentation · teamwork under pressure
