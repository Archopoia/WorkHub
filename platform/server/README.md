# The mailbox

WorkHub works without a server. A job travels as a link, an application and its answer travel as files. The mailbox is for Houses that want to spare everybody the files. It does four things:

- It serves the built site.
- It keeps open jobs where people can find them.
- It keeps sealed applications and sealed answers until the other side comes by. It cannot open them.
- It gives out the numbers from which a quest is dealt, and it notes when a record grew while somebody played.

It is one Node program without any other packages, and it keeps everything in one file.

## Run it

You need Node 22.18 or newer. Older versions cannot start TypeScript files directly.

```
cd platform
npm ci
npm run build        # writes the site to ../play
cd server
npm start
```

Open http://127.0.0.1:8787/ on the same machine. Ctrl+C closes the mailbox. It finishes what it is doing and leaves one tidy file.

Settings are environment variables. All of them may be left out.

| Name | Without it | What it is |
|---|---|---|
| `HOST` | `127.0.0.1` | The address it listens on. The default lets nobody in but this machine. |
| `PORT` | `8787` | `0` takes any free port and prints it. |
| `SITE` | `../../play` | The folder with the built site. |
| `MAILBOX` | `mailbox.db`, in this folder | The one file with everything in it. |
| `HOUSES` | everybody | The keys of the Houses that may publish here, separated by commas. |
| `KEEP_DAYS` | `183` | How long everything about a job stays after it was closed. |
| `MEGABYTES` | `1024` | The file never grows beyond this. |

**Set `HOUSES` before you let the internet in.** Without it anybody can publish a job, also one that pretends to come from somebody else. A House finds its key on its own page. The first key that publishes for a House owns that House here, and no other key can change its jobs or collect its applications.

## Put it behind HTTPS

Browsers only seal and open envelopes over HTTPS, or on the machine itself. So for anybody but you the mailbox needs a proxy in front that speaks HTTPS. Leave `HOST` as it is and let the proxy run on the same machine.

With [Caddy](https://caddyserver.com) this is the whole configuration. It fetches the certificate by itself and keeps no list of visitors unless you ask for one.

```
mailbox.example.org {
    reverse_proxy 127.0.0.1:8787
}
```

With nginx:

```
server {
    listen 443 ssl;
    server_name mailbox.example.org;
    ssl_certificate     /etc/letsencrypt/live/mailbox.example.org/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mailbox.example.org/privkey.pem;

    access_log off;
    client_max_body_size 2m;

    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Both headers matter. Without the first, all visitors share the limits of one. Without the second, the mailbox does not tell browsers to stay with HTTPS. `access_log off` matters too: the mailbox keeps no addresses, so the proxy should not do it either.

To keep it running on Linux, save this as `/etc/systemd/system/workhub-mailbox.service`, correct the two paths, and run `systemctl enable --now workhub-mailbox`.

```
[Unit]
Description=WorkHub mailbox
After=network.target

[Service]
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning /srv/workhub/platform/server/main.ts
Environment=MAILBOX=/var/lib/workhub/mailbox.db
Environment=HOUSES=
DynamicUser=yes
StateDirectory=workhub
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

## What it stores

| What | Why | Until when |
|---|---|---|
| Jobs: the text that is public anyway, the public key of the House, the day by which it answers, the moment it closed the job | So that people find them, and nobody else can change them | `KEEP_DAYS` after closing. If nobody closes a job, `KEEP_DAYS` after the day it promised its answers |
| Applications: a random id, the sealed envelope, a fingerprint of the applicant's secret, the numbers their quest was dealt from | So that the House can collect them, and only the applicant can take them back | Until the applicant takes them back, else with the job |
| How far somebody who is still playing has come: one sealed envelope, with the moment it arrived | So that the House can follow them while they play | Until the next one arrives, the application is handed in or it is taken back |
| Answers: sealed envelopes | So that the applicant can collect them | With the application |
| Fingerprints of records, with the first and the last moment each one was seen | So that a record cannot be written afterwards | With the application |
| Numbers that were given out and not used | So that nobody can bring their own | One day |

An application that was begun and never sent disappears within an hour after its job is over.

Of an application that was taken back, only the random id stays under its job, so that the House can be told to delete its copy. What is deleted is also overwritten in the file.

Addresses are never written down. To stop one address from taking the mailbox away from everybody else, it holds fingerprints of addresses in memory. They are mixed with a random number, and all of it is thrown away every hour. The mailbox writes nothing about requests, only its own errors.

## What it can see, and what it cannot

It sees that somebody with a random id applied for a job, when they played, how large their envelopes are and how many answers they got. Like every server it also sees the address of each request while it answers it.

It cannot see:

- **What is in an envelope.** Applications are sealed for the key of the House, answers for the key of the applicant. If a House loses its key, nobody can open what waits here, not even you. A House should save its backup file on the day it publishes.
- **What was done in a place.** The fingerprints are made with a key the mailbox does not have.
- **Who played.** It notices when a record was written afterwards, arrived all at once or was made on numbers of somebody's own choice. It does not notice that somebody else sat at the keyboard, that a program worked out the answers, or that a prepared record was played back at the speed of a person.
- **Whether a House is who it says it is.** That is what `HOUSES` is for.
- **What a House does with an application** once it has opened it.

A House only ever learns yes or no: the mailbox saw this record grow, or it cannot tell. It does learn from the mailbox who is on the road for its job and when they were last there, because people are told so before they begin. A "cannot tell" is normal after a lost connection or when an earlier visit is used again. It says nothing about the person, and nobody should be asked to explain it.

## Back it up

Everything is in the one file named by `MAILBOX`. This makes a copy while the mailbox is running. Run it in the folder where the file lies:

```
node --input-type=module -e "import { backup, DatabaseSync } from 'node:sqlite'; await backup(new DatabaseSync('mailbox.db'), 'copy.db')"
```

Do not copy the file by hand while the mailbox is running. The newest changes lie in a second file next to it.

To go back to a copy, stop the mailbox, delete `mailbox.db`, `mailbox.db-wal` and `mailbox.db-shm`, put the copy in the place of the first, and start again.

Keep copies for 30 days at most and delete them after that. People are told that an application they take back is gone, and in an old copy it is not. If you ever go back to a copy, whatever was taken back since then is there again, so tell the Houses.

## Limits

One address may ask 300 times at once and five times a second after that. 16 kilobytes sent count like one more question. That is enough for thirty people who play behind the same address. A House with more than 300 new applications gets the rest when it looks again after a minute. An application may be 1 megabyte, an answer 64 kilobytes, a job 20 kilobytes. These limits keep a careless visitor from doing damage. They do not stop somebody who attacks from many addresses.

## What can be asked of it

Everything lies under `/api/`. Jobs and lists travel as JSON, envelopes as plain bytes.

| | Who | What |
|---|---|---|
| `GET jobs`, `GET jobs/:job` | anybody | Open jobs, or one job, also a closed one, with the number of applications so far |
| `PUT jobs/:job`, `DELETE jobs/:job` | the House | Publishes or changes a job, closes it |
| `GET jobs/:job/applications` | the House | Ids of the applications, and which were taken back |
| `GET jobs/:job/progress` | the House | One envelope for everybody who is still playing, with the time since it arrived |
| `GET jobs/:job/applications/:application` | the House | One envelope |
| `POST jobs/:job/applications/:application/watched` | the House | Whether records grew while the mailbox was looking |
| `POST jobs/:job/applications/:application/replies` | the House | Leaves an answer |
| `POST entropy` | anybody | Fresh numbers, with the time |
| `POST jobs/:job/applications/:application/beats` | the applicant | The newest fingerprint of a record, or the numbers the quest was dealt from |
| `PUT jobs/:job/applications/:application/progress` | the applicant | How far they have come, in place of the one before |
| `PUT` and `DELETE jobs/:job/applications/:application` | the applicant | Hands an application in, takes it back |
| `GET jobs/:job/applications/:application/replies` | the applicant | The answers so far |

A House signs each request with its key. The signature covers the question, its content and the time, and holds for five minutes. An applicant sends a secret that is made from the key of this one application. `src/net/mailbox.ts` is the other end of all this, and `tests/server.test.ts` shows both at work.
