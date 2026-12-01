---
title: "Hardening a Linux server: what I learned"
tags: [blog, linux, cybersecurity]
date: 2026-12-01
publish: true
---

# Hardening a Linux server: what I learned

I was given a Linux server that had to stay online while people tried to break into it. Two services had to keep working the whole time: SSH on port 22 and a web application on port 5000. My job was to lock the server down without locking out the people who needed it.

These are the steps I took, in the order I would take them again.

## 1. Take a baseline before changing anything

Before touching the configuration, I took a snapshot of the system files with **AIDE** (file integrity monitoring) and set it to check every day. If a file changes later, AIDE flags it. Without a baseline, you have nothing to compare against.

## 2. Close the obvious door: SSH

SSH is the first thing attackers try. I changed three settings:

- Root login is off
- Only 3 login attempts per connection
- Idle sessions close after 5 minutes

I kept password login on, because my team still needed to get in. Hardening that blocks your own team is not a win.

## 3. Stop brute-force attacks automatically

I installed **fail2ban**. After 3 failed SSH logins, the attacking IP is banned for one hour. It runs on its own, so I don't have to watch the logs all day.

## 4. Keep the database off the network

The database only listens on the local machine. It has strong passwords, and the test databases and anonymous users are removed. If something does not need to be reachable from outside, it shouldn't be.

## 5. Check what is actually open

I scanned the server's ports to confirm that only 22 and 5000 were open, and that the database port was not exposed.

## 6. Audit, fix, repeat

I ran **Lynis**, a security auditing tool, and it scored the server 64. I applied its suggestions:

- Login warning banners
- Safer default permissions for new files
- Passwords expire after 90 days, and old ones can't be reused right away
- Core dumps disabled
- Compiler access limited to root

The score went from 64 to 70 while both services stayed up. I also ran **rkhunter** to scan for rootkits. The first scan was clean.

## 7. Plan for when something goes wrong

Every day, a cron job backs up the application code, the database and the config files to `/backup`. I wrote down what to do for each problem:

| Problem | What I do |
|---|---|
| Website defaced | Restore the app from backup |
| Database deleted | Restore the database from backup |
| SSH under attack | fail2ban bans the attacker |
| Files changed | AIDE alerts me |
| I lock myself out | Use the console |

A backup only counts if you know how to restore it.

## What I took away

- Security is a trade-off. Every lock has to leave the right people a way in.
- Automate what you can (fail2ban, AIDE, cron), so you can focus on what needs a human.
- Measure it. A tool like Lynis turns "I think it's secure" into a number you can improve.
