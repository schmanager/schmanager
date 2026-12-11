School Manager (Results + Billing + ID Cards + Lesson Plans in one site)

Deploy: Netlify > your site > Deploys > drag this whole folder onto the deploy box.
Environment variable needed for Results: ADMIN_CODE (6+ characters).
Optional, for AI-written lesson plans: GEMINI_API_KEY (free key from aistudio.google.com) or ANTHROPIC_API_KEY (paid). Without a key, Generate uses a built-in template.

/            switcher shell (installable app)
/results/    School Results app (uses /.netlify/functions/api)
/billing/    School Billing app (uses Firebase, as before)
/attendance/ Attendance app (scans the QR code on ID cards; camera needed)
/lessons/    Lesson Plans app (teachers and admin; reads the login saved by Results)
/idcards/    School ID Cards app (own app, reads the school data saved by Results on the same phone)

Results app > Tools tab (admin only): certificates (promotion, excellence, good conduct, attendance, participation, graduation),
blank class attendance register, and class list. All save as PDF, share, or print.

ID Cards app (admin only, separate from Results): portrait cards, 54 x 85.6 mm, front + back, round photo, name, reg/staff no and a QR code of that number.
 - Pupils tab: pick a class; one card per pupil (name, class, reg. no, sex, date of birth, photo).
 - Teachers & staff tab: one card per teacher (from Results > Settings > Teachers) plus anyone you add by hand
   (e.g. Head of School). Add a photo, position, staff no. and phone for each.
 - Layout: one card per page (card size) or A4 sheets of 9 cards (fronts, then backs; print double-sided, flip on long edge).
 - Save as one PDF, share, or a ZIP with a separate PDF for each person.
 Pupil photos, logo, stamp, school details and teacher names come from the Results app; log in as admin there first.

Lesson Plans app (teachers and admin; each plan includes a lesson note on the topic): pick class, subject, topic and time, then Generate (AI, or the built-in template if AI is not set up)
or Write it myself. Every part is editable: objectives, previous knowledge, materials, references, introduction, presentation steps
(teacher and pupil activity with minutes), evaluation questions, summary, assignment. Save as PDF (A4) or share. Plans are kept on the phone.
Note: Netlify functions time out at 10 seconds by default; AI plans usually take 5-15 seconds. If generation times out, the app falls back to the template (ask Netlify to raise the function timeout, or keep the fast default model).

Attendance app: choose the date and class (or Teachers & staff, admin only), tap Scan ID cards and point the camera at a card's QR code.
The person is marked present with the time (a second scan shows 'already marked'). Tap a name to mark or unmark by hand. Download the list as CSV.
Scanning uses the phone's built-in QR reader where available, otherwise a small scanner library that needs internet the first time.
Attendance is kept on the phone that scanned it (not synced to the server).
Attendance camera: if the live camera is blocked (for example inside an Android app wrapper such as Median), use "Take photo of a card" instead.
In a Median app, enable camera access in the app's permission settings and rebuild the app.

Lesson generation runs as a Netlify background function (netlify/functions/lesson-background.mjs), so it is not cut off at 10 seconds.
The app starts a job, then checks api.mjs (lesson_get) every few seconds, usually finishing in under a minute (up to 4 minutes is allowed).
Each plan includes a full lesson note of about 700-1000 words (headings start with '## ' in the editor).

Lesson Plans upgrade (NERDC format, vetting, A4 export, per-teacher storage)
- Metadata: Term (1st/2nd/3rd), Week 1-12, Nigerian class list (Nursery 1-3, Primary 1-6, JSS 1-3, SS 1-3), duration 40/80 minutes.
- Objectives always start "By the end of the lesson, the students should be able to" (typed prefixes are removed so it never doubles).
- Presentation is a 3-column grid (Teacher's Activities | Students' Activities | Board Summary). Board Summary is styled like a blackboard.
- "Generate with AI" sits beside the topic; "Fill with AI" does the same inside an open plan. The AI is told to follow the NERDC curriculum for the class, term and week.
- Vetting: Draft > Pending Approval > Approved. The Head Teacher (admin code) opens a plan, adds a comment, signs with a finger and approves or returns it. Approved plans are locked for the teacher and print with the stamp.
- Each teacher only sees their own plans (server folder lp/<teacher>/). The admin sees every plan and can filter by class and status. Teachers can only save plans for classes or subjects assigned to them in Results > Settings > Teachers.
- Export (A4): PDF and Word (.docx). The first export needs internet once to load the PDF/Word tools; after that the app keeps them for offline use.
- Sync badge: "Saved locally" (waiting or offline) / "Synced to cloud". Plans always save on the phone first and upload when the network returns.

Multiple schools (selling the app)
- One Netlify site now serves many schools. Each school has its own private data (separate store), its own admin code and its own teachers.
- NEW env var in Netlify: OWNER_CODE (8+ characters). It opens /owner/ where you create schools, extend subscriptions, suspend, set the monthly AI limit and reset admin codes.
- Creating a school gives you a School ID, a link (yourdomain/s/<school-id>) and a one-time admin code, with a ready WhatsApp welcome message.
- Teachers open the school link once; the School ID is remembered on the phone. Or they type the School ID on the login screen.
- Terre d'Or keeps working exactly as before (no School ID needed). Its admin code is still ADMIN_CODE in Netlify and its data is untouched.
- Subscription: after the "paid until" date a school becomes read-only (can still view and download). Suspended schools are locked completely.
- AI lesson plans are counted per school per month and stop at the limit you set (default 300). Your GEMINI_API_KEY / ANTHROPIC_API_KEY is shared by all schools.

Online payment (Paystack)
- Env var in Netlify: PAYSTACK_SECRET_KEY (start with the sk_test_ key, switch to sk_live_ when ready). Redeploy after adding it.
- In Paystack: Settings > API Keys & Webhooks > set the Webhook URL to  https://YOUR-SITE.netlify.app/.netlify/functions/api
- In /owner/ tap "Price" on each school (naira per term). One term adds 90 days, a full year adds 365 days and costs 3 terms.
- Schools pay at /pay/ (admin code needed). After Paystack confirms, the subscription extends automatically. Expired schools can still open /pay/.
- The app shows a renewal strip to everyone in the school 14 days before the end date and after it expires.

In-app payment: admins see a "Subscription" tab in the app. Tapping Renew opens it and the Paystack payment window pops up inside the app (falls back to Paystack's page if the popup cannot load).

Bank transfer payment (no gateway needed)
- /owner/ > "Bank account for transfers": enter your bank, account number and account name once. Schools see them on the Subscription tab.
- A school picks a plan, transfers the amount and taps "I have paid". That school then shows a yellow "Says they paid" box in /owner/.
- Check your bank alert, then tap "Money received". The subscription extends by one term (90 days) or one year (365 days) automatically. Tap "Not received" to clear it.
- Set each school's price per term with the "Price" button. Paystack can be switched on later without changes (add PAYSTACK_SECRET_KEY).

AI speed: set ANTHROPIC_API_KEY in Netlify (console.anthropic.com > API keys). Claude is now tried first and is much faster than Gemini. If GEMINI_API_KEY is also set it is only used as a backup. Set AI_PROVIDER=gemini to prefer Gemini again.

Free fast AI (Groq): create a free key at console.groq.com/keys and add it in Netlify as GROQ_API_KEY. Order used: Claude (if ANTHROPIC_API_KEY set), then Groq, then Gemini. If one fails or is busy the next is tried. AI_PROVIDER=claude|groq|gemini picks which goes first.

Delete school, backups, legal pages
- /owner/ > "Your business details": enter your business name, email and phone once. They fill in the Privacy Policy (/privacy/) and Terms (/terms/) pages.
- Backup button on every school card downloads all of that school's data as one .json file. School admins get the same button on their Subscription tab.
- Delete button (not shown for the original school): offers a backup first, then asks you to type the school name. Deleting is permanent.
- The Privacy Policy and Terms are plain-language drafts. Have a Nigerian lawyer review them (retention period, refund rule and liability limit are business choices you can change in the page files).

Attendance: parent alerts, late pickup fees and automatic SMS
- Arrival tab: every child scanned/marked present can be alerted (tap the phone icon next to the name, or "Alert next parent"). WhatsApp opens with the message ready, or use Phone SMS.
- Pickup tab: scan the card when the child is collected. After closing time + grace the late fee is worked out automatically (settings on the Pickup tab: closing time, free minutes, fee per period, flat fee, currency). "Still at school" lists children not yet collected with an alert button. Late fees have an Unpaid/Paid toggle and a CSV download.
- Parent phone numbers come from Results > pupil > Parent's phone (numbers starting with 0 get the country code, default 234).
- Attendance, pickups and late fees now sync to the school server, so every phone shows the same records. Works offline too: changes wait on the phone and upload when it is back online. The header shows Synced / waiting / Offline. Teachers only see and change their own classes; the admin sees everything. Unpaid late fees from all days are listed on the Pickup tab with a Paid button.

Automatic SMS (optional, uses Termii)
- Env vars in Netlify: TERMII_API_KEY and TERMII_SENDER_ID (an approved sender ID from your Termii account). Optional: TERMII_CHANNEL (default dnd, which reaches DND numbers; use generic if your sender ID is not approved for dnd) and TERMII_BASE (default https://api.ng.termii.com). Redeploy after adding them.
- Each school has a monthly SMS limit. In /owner/ tap "SMS limit" on a school (0 = off). Terre d'Or defaults to 1000 a month; new schools default to 0, so you decide who gets it (every SMS costs you Termii credit).
- When it is on, the Attendance page shows "Send SMS to parents automatically". The SMS goes out about 20 seconds after the scan (tap the name to undo a wrong scan). Messages that cannot be sent (no internet) wait and go when the phone is back online.
- The server builds the message itself from fixed templates using the phone number saved in the school's own pupil records, so it cannot be used to text arbitrary numbers. A child's arrival/pickup SMS is sent once per day. Teachers can only alert pupils in their own class.
- Without Termii keys nothing changes: the page keeps the WhatsApp / Phone SMS buttons.

Stored per school as att/<date>/<class> plus an 'attfee' ledger of unpaid late fees (included in the school backup).

Custom school stamp (Results > Settings > Official stamp designer)
- Pick one of 4 designs (Classic seal, Bold band, Rosette, Office badge), then set the stamp name, motto, centre (initials, logo, logo in ink colour, year founded, or your own text), colour and ink look (clean or worn rubber stamp).
- Name and motto default to the School name and Tagline in Settings. "Use this stamp" saves it and it appears on every report sheet and certificate as the Head of School stamp.
- Uploading a picture in "Signature / stamp" still works and replaces the designed stamp.

Head of School signature (Results > Settings > Head of School's signature)
- Draw the signature once with a finger (pick dark blue, black or blue ink, Undo, Clear). It is saved as a transparent image and placed inside the stamp, on every report sheet and certificate. For the neatest result set the stamp's Centre to 'Blank (for signature)'. Stamps are shown larger than before.
- With a signature but no stamp, the sheet shows the signature above a signing line.

