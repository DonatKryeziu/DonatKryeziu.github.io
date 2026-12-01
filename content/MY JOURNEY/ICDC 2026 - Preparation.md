---
publish: true
title: "ICDC 2026: how I prepared"
tags: [experience, learning, cybersecurity, linux]
date: 2026-02
updated: 2026-11-06
---

# ICDC 2026: how I prepared

Back to [[Cyber Defense Competition(CDC)]] · [[Timeline]]

## Starting point

My team listed seven roles: Linux Defender B, Windows Defender A, Windows Defender B, Network/Firewall Engineer, Monitoring/IDS Analyst, Documentation Lead and Floater/Incident Responder. I had little experience in any of them and had two options: **Floater** or **Linux Defender B**.

## Why I chose Linux Defender B

I wanted the role that would teach me the most for a cybersecurity career, and Linux is where I am strongest. I compared the two roles with the help of an AI assistant and picked the one with clear, defined tasks:

- My team's description of the role: databases, backups and file integrity
- It matches the skills I want for cloud and security work: hardening, backup and recovery, monitoring for changes

## The 17-day study plan

With the competition 17 days away, I built a study plan with an AI assistant, starting from zero on the role.

| Phase | Days | Focus |
|---|---|---|
| Foundations | 1-7 | Command-line survival and permissions; users, accounts and sudo; file integrity (hashes, AIDE); backups with tar and cron |
| Competition prep | 8-14 | Database security; service hardening (SSH, open ports, unneeded services); bash scripts for quick audits and backups; timed practice on three virtual machines |
| Final prep | 15-17 | A checklist of commands, a 60-minute full-defense speed run, rest before the day |

Day 1 session (2 hours): install a database, make it listen on localhost only, set strong credentials, create a limited user, find the logs, and write a short report of what I did.

## Principles I applied

These came out of the preparation and show up in my defense write-up in [[Cyber Defense Competition(CDC)]]:

- Take a baseline first, then compare against it (AIDE file integrity snapshot)
- A backup only counts if I know how to restore it (written recovery steps for each attack scenario)
- Keep the database off the network (local-only access)
- Limit what an attacker can try (SSH root login off, 3 attempts, fail2ban)
- Keep a log of every change
