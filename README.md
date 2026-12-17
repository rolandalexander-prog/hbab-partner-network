# HBAB Partner Network

A private network for the Healthcare Business Association at Berkeley. Partner biotech companies post jobs, internships and research positions (part time or full time), HBAB students apply, and biotech mentors share a booking link for 20-minute coffee chats.

It is a plain website (no build step) that runs on GitHub Pages, with logins and data in a free Supabase project.

## Who can do what

| Person | How they get in | What they can do |
|---|---|---|
| Student | Signs in with a berkeley.edu email, approved automatically | Browse openings, apply, track and withdraw applications, book mentors |
| Partner company | Signs up, then the board approves them | Post, edit, close and delete their own openings; see only their own applicants; set each applicant's status; download applicants as a spreadsheet |
| Mentor | Signs up, then the board approves them | Add or pause a 20-minute booking link and profile |
| HBAB board | Set by hand once, then from the Board tab | Approve or decline accounts, change roles, see every posting and application, remove postings |

Signed-out visitors see nothing but the sign-in page. Students never see other students' applications, and a company never sees applicants to another company's roles. These rules live in the database itself (`supabase/schema.sql`), so they hold even if someone edits the page.

## Setup (about 20 minutes)

### 1. Create the database
1. Make a free account at supabase.com and create a new project (any name, such as `hbab-network`; pick a US West region).
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and press **Run**.

### 2. Connect the site to it
1. In Supabase, open **Project Settings > API**.
2. Copy the **Project URL** and the **anon public** key into `config.js`.
   The anon key is designed to be public. The private "service_role" key must never go in this site.

### 3. Put the site online with GitHub Pages
1. Create a new GitHub repository (for example `partners` under the hbab-berkeley account) and upload `index.html`, `styles.css`, `app.js` and `config.js`.
2. In the repository, open **Settings > Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
3. The site appears at `https://hbab-berkeley.github.io/partners/` a minute later.

### 4. Tell Supabase where the site lives
In Supabase, open **Authentication > URL Configuration**:
- **Site URL:** your GitHub Pages address from step 3.
- **Redirect URLs:** add the same address.

### 5. Make yourself the first board member
1. Open the site and sign in with your berkeley.edu email (you'll be a student at first).
2. In Supabase **SQL Editor**, run this with your own email:
   ```sql
   update public.profiles set role = 'board', status = 'approved'
   where email = 'your-email@berkeley.edu';
   ```
3. Refresh the site. You now have a **Board** tab, and you can promote other board members from there.

### 6. Before inviting partners
Supabase's built-in email sender only allows a few sign-in emails an hour, which is fine for testing but not for a launch. Under **Authentication > Emails > SMTP Settings**, connect a real sender (for example a free Resend or Brevo account, or a club Gmail with an app password). You can also edit the sign-in email's wording under **Email Templates**.

## Inviting people
- **Partners and mentors:** send them the site link and ask them to choose "A partner company" or "A biotech mentor" when they sign in. They'll appear under **Board > Waiting for approval**.
- **Students:** share the link in HBAB channels. Any berkeley.edu address gets in right away.

## Linking from the main HBAB site
Add a link such as "Partner Network" to the main site's Work With Us and Join Us sections, pointing to the new address.

## Files
- `index.html`, `styles.css`, `app.js`: the site
- `config.js`: the two Supabase values
- `supabase/schema.sql`: tables and privacy rules (safe to run again after changes)

## Preview mode

While `config.js` is blank, the site opens a preview with made-up sample data (from `demo.js`) and a bar to view it as a student, partner, mentor, board member, waiting account or signed-out visitor. Nothing in the preview is saved. Once you fill in `config.js`, the preview never loads. You can delete `demo.js` after launch if you like.
