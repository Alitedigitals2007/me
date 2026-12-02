try { process.loadEnvFile(); } catch {}
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('localhost')
    ? false
    : { rejectUnauthorized: false }
});

const DEFAULT_SETTINGS = {
  site_name: 'Alite',
  tagline: 'Portfolio, blog & marketplace',
  hero_name: 'Alite',
  hero_title: 'Builder & creator',
  hero_bio: '',
  hero_photo: '/img/me.jpg',
  about_bio: '',
  social_twitter: '',
  social_github: '',
  social_linkedin: '',
  social_instagram: '',
  contact_email: '',
  telegram_chat_id: '',
  og_image: '/img/logo.png'
};

const AD_SLOTS = [
  { name: 'Homepage banner', position: 'home_banner', price_per_day: 2000, max_active: 1, description: 'Large banner at the top of the homepage' },
  { name: 'Sidebar', position: 'sidebar', price_per_day: 800, max_active: 2, description: 'Sidebar ad shown across blog & portfolio pages' },
  { name: 'Blog inline', position: 'blog_inline', price_per_day: 1000, max_active: 1, description: 'Inline ad inside blog posts' },
  { name: 'Story inline', position: 'story_inline', price_per_day: 1000, max_active: 1, description: 'Inline ad inside stories' },
  { name: 'Story bottom', position: 'story_bottom', price_per_day: 900, max_active: 1, description: 'Ad at the end of a story' }
];

const REAL_CONTENT_SETTINGS = {
  site_name: 'ALITE',
  tagline: 'Full-Stack System Architect · Web Designer · Student Leader · Data Analyst · Project Manager',
  hero_name: 'Atilola Israel Ayomide',
  hero_title: 'Full-Stack System Architect',
  hero_bio: 'I build smart systems that help people manage, grow, and succeed through technology and structured thinking. I architect the logic that runs your business while you sleep — high-end systems, designed for the streets of Nigeria and the markets of the world.',
  about_bio: 'I am a driven multi-dimensional individual with a strong passion for technology, leadership, and building systems that solve real-world problems. My journey started from curiosity — evolving into a love for using technology to lead. Today I focus on designing platforms and coordinating people effectively. Execution over excuses.',
  contact_whatsapp: '2349154681851',
  contact_email: ''
};

const AD_PACKAGES = [
  { name: 'Website only', mediums: 'website', daily_rate: 1200, bundle_3_rate: 3200, description: 'Your ad runs on this website — 1 day ₦1,200 · 3 days ₦3,200' },
  { name: 'Channel only', mediums: 'channel', daily_rate: 1000, bundle_3_rate: 1800, description: 'Your ad runs on my channel — 1 day ₦1,000 · 3 days ₦1,800' },
  { name: 'Status only', mediums: 'status', daily_rate: 1000, bundle_3_rate: 2500, description: 'Your ad runs on my WhatsApp status — 1 day ₦1,000 · 3 days ₦2,500' },
  { name: 'Channel + Status', mediums: 'channel,status', daily_rate: 1500, bundle_3_rate: 4000, description: 'Your ad runs on my channel and WhatsApp status — 1 day ₦1,500 · 3 days ₦4,000' },
  { name: 'Website + Channel', mediums: 'website,channel', daily_rate: 1700, bundle_3_rate: 5000, description: 'Your ad runs on this website and my channel — 1 day ₦1,700 · 3 days ₦5,000' },
  { name: 'All three', mediums: 'website,channel,status', daily_rate: 2000, bundle_3_rate: 5000, description: 'Website + channel + status — full reach — 1 day ₦2,000 · 3 days ₦5,000' }
];

const EDUCATION_SEED = [
  {
    institution: 'University of Ibadan',
    program: '300 Level – Physics (Civil Engineering in view)',
    start_date: '2023',
    end_date: 'Present',
    description: 'Class representative across levels and an active student leader — from PSRC and FASAA SRC assemblies to helpdesk committees, orientation programs and the Board of Representatives.',
    order_index: 0,
    type: 'education'
  },
  {
    institution: 'Global Wealth Institute',
    program: 'Final Year – Project Stage',
    start_date: '',
    end_date: '',
    description: '',
    order_index: 1,
    type: 'education'
  },
  { institution: 'Certification', program: 'SEO Optimization', start_date: '', end_date: '', description: '', order_index: 10, type: 'certification' },
  { institution: 'Certification', program: 'Web Design', start_date: '', end_date: '', description: '', order_index: 11, type: 'certification' },
  { institution: 'Certification', program: 'Project Management', start_date: '', end_date: '', description: '', order_index: 12, type: 'certification' },
  { institution: 'Certification', program: 'Human Resource Management', start_date: '', end_date: '', description: '', order_index: 13, type: 'certification' },
  { institution: 'Certification', program: 'Quality Assurance & Control', start_date: '', end_date: '', description: '', order_index: 14, type: 'certification' }
];

const ROLES_SEED = [
  { title: 'Class Representative', org: 'Physics 100L, University of Ibadan', start_date: '2023', end_date: '2024', description: 'Class Representative (Current) — 100L.', order_index: 0 },
  { title: 'Member', org: 'PSRC (7th Assembly)', start_date: '2023', end_date: '2024', description: '100L.', order_index: 1 },
  { title: 'Coordinator', org: 'Board of 100L Reps', start_date: '2023', end_date: '2024', description: '100L.', order_index: 2 },
  { title: 'Co-host', org: 'Stadium of Elites', start_date: '2023', end_date: '2024', description: '100L.', order_index: 3 },
  { title: 'PR Team', org: 'Ibiza 3.0', start_date: '2023', end_date: '2024', description: '100L.', order_index: 4 },
  { title: 'Webinar Host', org: 'Freshmen Orientation', start_date: '2023', end_date: '2024', description: '100L.', order_index: 5 },
  { title: 'Organizer', org: 'Post-UTME Mock', start_date: '2023', end_date: '2024', description: '100L.', order_index: 6 },
  { title: 'Delegate', org: 'Energy Club Seminar', start_date: '2023', end_date: '2024', description: '100L.', order_index: 7 },
  { title: 'Class Representative', org: 'Physics 200L, University of Ibadan', start_date: '2024', end_date: '2025', description: '200L.', order_index: 8 },
  { title: 'Chief Whip', org: 'PSRC (8th Assembly)', start_date: '2024', end_date: '2025', description: '200L.', order_index: 9 },
  { title: 'Member', org: 'Faculty SRC (14th Assembly)', start_date: '2024', end_date: '2025', description: '200L.', order_index: 10 },
  { title: 'Coordinator', org: 'Board of Reps, UI', start_date: '2024', end_date: '2025', description: '200L.', order_index: 11 },
  { title: 'Member', org: 'FASSA Helpdesk Committee', start_date: '2024', end_date: '2025', description: '200L.', order_index: 12 },
  { title: 'Member', org: 'UISU Helpdesk Committee', start_date: '2024', end_date: '2025', description: '200L.', order_index: 13 },
  { title: 'PR Team', org: 'Ibiza 4.0', start_date: '2024', end_date: '2025', description: '200L.', order_index: 14 },
  { title: 'PR Team', org: 'FASSA Week', start_date: '2024', end_date: '2025', description: '200L.', order_index: 15 },
  { title: 'Co-Head', org: 'FASSA Supporters Committee', start_date: '2024', end_date: '2025', description: '200L.', order_index: 16 },
  { title: 'Member', org: 'FASSA Finance Committee', start_date: '2024', end_date: '2025', description: '200L.', order_index: 17 },
  { title: 'Publicity Member', org: 'UISU Electoral Commission', start_date: '2024', end_date: '2025', description: '200L.', order_index: 18 },
  { title: 'Publicity Member', org: 'JAW WAR', start_date: '2024', end_date: '2025', description: '200L.', order_index: 19 },
  { title: 'Founder', org: 'GradeSense Pro (200+ users)', start_date: '2024', end_date: 'Present', description: '200L.', order_index: 20 },
  { title: 'Deputy Speaker', org: 'FASAA SRC (15th Assembly)', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 21 },
  { title: 'Member', org: 'PSRC (9th Assembly)', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 22 },
  { title: 'Delegate', org: 'DMUN Conference', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 23 },
  { title: 'Chairperson', org: 'UISU Freshers Helpdesk', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 24 },
  { title: 'Team Lead', org: 'RKH WhatsApp Channel', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 25 },
  { title: 'Team Lead', org: 'RKH Archives', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 26 },
  { title: 'Host', org: 'SIWES Orientation Webinar', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 27 },
  { title: 'Publicity Member', org: 'TLDs', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 28 },
  { title: 'Class Representative', org: 'Physics 300L, University of Ibadan', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 29 },
  { title: 'Co-Host', org: 'Fresher Orientation', start_date: '2025', end_date: 'Present', description: '300L.', order_index: 30 }
];

const WELCOME_POST = {
  title: 'Welcome to my new platform',
  slug: 'welcome-to-my-new-platform',
  excerpt: 'One home for my work, my writing, my store and my ideas — built to scale without friction.',
  content:
    '<p>Welcome to my new home on the web. This platform brings together everything I build and do: my portfolio, this blog, my marketplace and even paid ad placements for partners who want to reach my audience.</p><h2>What you will find here</h2><ul><li><strong>Portfolio</strong> — projects I have designed and shipped, from full web systems to automation tools.</li><li><strong>Blog</strong> — writing on technology, student leadership and building in public.</li><li><strong>Marketplace</strong> — products and services I offer, plus curated listings from others.</li><li><strong>Advertise</strong> — affordable, transparent ad slots for partners.</li></ul><p>I build smart systems that help people manage, grow, and succeed through technology and structured thinking. Execution over excuses.</p>',
  tags: 'platform, welcome',
  status: 'published'
};

async function seedRealContent() {
  // DO NOTHING everywhere: never overwrite values the admin changed from the dashboard
  for (const [k, v] of Object.entries(REAL_CONTENT_SETTINGS)) {
    await pool.query(
      'INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING',
      [k, v]
    );
  }
  console.log('-- Real content: settings filled --');

  const edu = await pool.query('SELECT COUNT(*)::int AS c FROM education');
  if (edu.rows[0].c === 0) {
    for (const e of EDUCATION_SEED) {
      await pool.query(
        'INSERT INTO education (institution, program, start_date, end_date, description, order_index, type) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [e.institution, e.program, e.start_date, e.end_date, e.description, e.order_index, e.type]
      );
    }
    console.log('-- Real content: education seeded --');
  }

  const roles = await pool.query('SELECT COUNT(*)::int AS c FROM roles');
  if (roles.rows[0].c === 0) {
    for (const r of ROLES_SEED) {
      await pool.query(
        'INSERT INTO roles (title, org, start_date, end_date, description, order_index) VALUES ($1,$2,$3,$4,$5,$6)',
        [r.title, r.org, r.start_date, r.end_date, r.description, r.order_index]
      );
    }
    console.log('-- Real content: roles seeded --');
  }

  const posts = await pool.query('SELECT COUNT(*)::int AS c FROM blog_posts');
  if (posts.rows[0].c === 0) {
    await pool.query(
      `INSERT INTO blog_posts (title, slug, excerpt, content, tags, status, publish_at)
       VALUES ($1,$2,$3,$4,$5,'published',now())`,
      [WELCOME_POST.title, WELCOME_POST.slug, WELCOME_POST.excerpt, WELCOME_POST.content, WELCOME_POST.tags]
    );
    console.log('-- Real content: welcome post seeded --');
  }
}

async function main() {
  console.log('-- Connecting to database --');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  // Split into individual statements so each runs independently.
  // This prevents one failing statement from blocking the rest (e.g. new tables).
  // Comment lines are stripped, not used to discard the statement they precede,
  // otherwise every table introduced after a "-- section" header is never created.
  const statements = schema
    .split(';')
    .map((s) =>
      s
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter((s) => s.length > 0);
  for (const stmt of statements) {
    try {
      await pool.query(stmt);
    } catch (e) {
      // Non-fatal: log and continue so other tables still get created
      console.log(`  (skipped statement: ${(e.message || String(e)).slice(0, 80)})`);
    }
  }
  console.log('-- Tables ready --');

  for (const s of AD_SLOTS) {
    await pool.query(
      `INSERT INTO ad_slots (name, position, price_per_day, max_active, description)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (position) DO NOTHING`,
      [s.name, s.position, s.price_per_day, s.max_active, s.description]
    );
  }
  console.log('-- Ad slots seeded --');

  for (const p of AD_PACKAGES) {
    await pool.query(
      `INSERT INTO ad_packages (name, mediums, daily_rate, bundle_3_rate, description)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (name) DO NOTHING`,
      [p.name, p.mediums, p.daily_rate, p.bundle_3_rate, p.description]
    );
  }
  console.log('-- Ad packages seeded --');

  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    await pool.query('INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING', [k, v]);
  }
  console.log('-- Default settings seeded --');

  await seedRealContent();

  // Birthday settings
  const bdayExists = await pool.query('SELECT COUNT(*)::int AS c FROM birthday_settings');
  if (bdayExists.rows[0].c === 0) {
    await pool.query(
      `INSERT INTO birthday_settings (birthday_date, title, subtitle, google_drive_folder, use_drive_photos)
       VALUES ('2026-10-30', 'Happy Birthday Alite', 'Atilola Israel Ayomide · 30 Oct 2026', '1Ck8R9eLPfv3CvvjRBI9jwNjUWhbKAKrs', true)`
    );
    console.log('-- Birthday settings seeded --');
  }

  const email = (process.env.ADMIN_EMAIL || '').trim();
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  const explicitUsername = (process.env.ADMIN_USERNAME || '').trim();
  if (email && password) {
    const hash = await bcrypt.hash(password, 10);
    const isEmail = email.includes('@');
    const em = isEmail ? email : null;
    const username = explicitUsername || (isEmail ? email.split('@')[0] : email);
    const { rows: existing } = await pool.query(
      'SELECT id FROM users WHERE username = $1 OR ($2::text IS NOT NULL AND email = $2) LIMIT 1',
      [username, em]
    );
    const hasOldPasswordCol = (await pool.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='password'`
    )).rowCount > 0;
    if (existing.length) {
      await pool.query('UPDATE users SET username=$2, email=$3, password_hash=$4, role=$5 WHERE id=$1', [
        existing[0].id, username, em, hash, 'admin'
      ]);
      if (hasOldPasswordCol) await pool.query('UPDATE users SET password=$2 WHERE id=$1', [existing[0].id, hash]);
    } else if (hasOldPasswordCol) {
      await pool.query(
        'INSERT INTO users (email, username, password_hash, password, role) VALUES ($1,$2,$3,$3,$4)',
        [em, username, hash, 'admin']
      );
    } else {
      await pool.query(
        'INSERT INTO users (email, username, password_hash, role) VALUES ($1,$2,$3,$4)',
        [em, username, hash, 'admin']
      );
    }
    console.log(`-- Admin ready (login: ${email}${em ? ` or username "${username}"` : ''}) --`);
  } else {
    console.log('-- WARNING: ADMIN_EMAIL/ADMIN_PASSWORD not set in .env, admin not created --');
  }

  // ---- Academy seed data: course, lessons, assignments, quizzes with questions ----
  try {
    await ensureAcademySchemaFromSeed();

    const courseExists = await pool.query('SELECT id FROM courses WHERE slug = $1 LIMIT 1', ['introduction-to-web-development']);
    if (courseExists.rows.length === 0) {
      const { rows: courseRows } = await pool.query(
        `INSERT INTO courses (title, slug, description, price, status, delivery, level, duration, image_url, order_index)
         VALUES ($1,$2,$3,$4,'published','internal','Beginner','6 weeks','',0)
         RETURNING id`,
        ['Introduction to Web Development', 'introduction-to-web-development', 'Learn HTML, CSS, and JavaScript from scratch. Build real projects and deploy them.', '0']
      );
      const courseId = courseRows[0].id;

      const { rows: modRows } = await pool.query(
        `INSERT INTO modules (course_id, title, order_index) VALUES ($1,'HTML & CSS Basics',0),($1,'JavaScript Fundamentals',1),($1,'Final Project',2) RETURNING id, title`,
        [courseId]
      );
      const htmlCssModule = modRows[0].id;
      const jsModule = modRows[1].id;
      const projectModule = modRows[2].id;

      await pool.query(
        `INSERT INTO lessons (course_id, module_id, title, content, order_index, is_free_preview) VALUES
         ($1,$2,'What is the Web?', 'The web is a system of interlinked hypertext documents accessed via the Internet.',0,true),
         ($1,$2,'HTML Structure', 'HTML uses tags to structure content. Every page needs <!DOCTYPE>, <html>, <head>, and <body>.',1,true),
         ($1,$2,'CSS Styling', 'CSS controls how HTML elements look — colors, fonts, spacing, and layout.',2,false),
         ($1,$3,'Variables & Data Types', 'JavaScript lets you store data with let, const, and var. Types include strings, numbers, booleans.',3,false),
         ($1,$3,'Functions & Events', 'Functions are reusable blocks of code. Events make pages interactive.',4,false),
         ($1,$4,'Capstone Project', 'Build a multi-page website using everything you learned.',5,false)`
      );

      const { rows: lessonRows } = await pool.query('SELECT id, title FROM lessons WHERE course_id=$1 ORDER BY id ASC', [courseId]);
      const lessonMap = Object.fromEntries(lessonRows.map((l) => [l.title, l.id]));

      // Assignments (some scored, some practice)
      await pool.query(
        `INSERT INTO assignments (course_id, lesson_id, title, instructions, due_at, max_score, is_scored, max_submissions, required_for_next_lesson) VALUES
         ($1,NULL,'Personal Bio Page','Create a single HTML page about yourself. Include a photo, a short bio, and links to your social profiles.',NULL,100,true,3,true),
         ($1,$2,'CSS Practice','Style your bio page with CSS. Use at least 5 different selectors and a responsive layout.',NULL,100,true,3,false),
         ($1,$3,'JS Calculator','Build a working calculator in JavaScript. It should add, subtract, multiply, and divide.',NULL,100,true,2,false),
         ($1,$4,'Portfolio Review','Submit a link to your finished portfolio website for review.',NULL,0,false,1,false)`
      );

      // Quiz with questions (can be graded later)
      const { rows: quizRows } = await pool.query(
        `INSERT INTO quizzes (course_id, lesson_id, title, pass_pct, is_final_exam, is_scored, max_attempts)
         VALUES ($1,$2,'HTML & CSS Basics Quiz',70,false,true,3),
                ($1,$3,'JavaScript Fundamentals Quiz',70,false,true,3),
                ($1,$5,'Final Exam',80,true,true,1)
         RETURNING id, title`,
        [courseId, lessonMap['What is the Web?'], lessonMap['Variables & Data Types'], lessonMap['Capstone Project']]
      );

      const htmlCssQuiz = quizRows[0].id;
      const jsQuiz = quizRows[1].id;
      const finalExam = quizRows[2].id;

      await pool.query(
        `INSERT INTO quiz_questions (quiz_id, question, options, correct_index, order_index) VALUES
         ($1,'What does HTML stand for?', '["Hyper Text Markup Language","High Text Markup Language","Hyper Tabular Markup Language","None of these"]'::jsonb,0,0),
         ($1,'Which tag is used for the largest heading?', '["<heading>","<h1>","<head>","<h6>"]'::jsonb,1,1),
         ($1,'Which CSS property controls text color?', '["font-color","text-color","color","text-style"]'::jsonb,2,2),
         ($2,'Which keyword declares a block-scoped variable?', '["var","let","const","all of the above"]'::jsonb,1,0),
         ($2,'What is the output of typeof null?', '["null","object","undefined","number"]'::jsonb,1,1),
         ($3,'Which method selects an element by ID?', '["getElementByClass()","getElementById()","querySelectorAll()","getElementsByTagName()"]'::jsonb,1,0),
         ($3,'What does JSON stand for?', '["JavaScript Object Notation","JavaScript Ordered Notation","Java Simple Object Notation","None"]'::jsonb,0,1)`
      );

      console.log(`-- Academy seed: course "${courseRows[0].title}" with lessons, assignments, and quizzes created --`);
    } else {
      console.log('-- Academy seed: course already exists, skipping --');
    }
  } catch (e) {
    console.log(`-- Academy seed skipped: ${(e.message || String(e)).slice(0, 100)} --`);
  }

  console.log('-- Seed complete --');
  await pool.end();
}

async function ensureAcademySchemaFromSeed() {
  const { Pool } = require('pg');
  const localPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false }
  });
  const fs = require('fs');
  const path = require('path');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const statements = schema.split(';').map((s) => s.trim()).filter((s) => s.length > 0 && !s.startsWith('--'));
  for (const stmt of statements) {
    try { await localPool.query(stmt); } catch {}
  }
  const ddl = `
CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE courses ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE courses ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published';
ALTER TABLE courses ADD COLUMN IF NOT EXISTS delivery TEXT NOT NULL DEFAULT 'internal';
ALTER TABLE courses ADD COLUMN IF NOT EXISTS level TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN IF NOT EXISTS duration TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN IF NOT EXISTS animation_text TEXT NOT NULL DEFAULT '';
ALTER TABLE courses ADD COLUMN IF NOT EXISTS text_animation TEXT NOT NULL DEFAULT 'none';
ALTER TABLE courses ADD COLUMN IF NOT EXISTS animation_speed INT NOT NULL DEFAULT 1;
UPDATE courses SET slug = lower(regexp_replace(title, '[^a-zA-Z0-9]+', '-', 'g')) WHERE slug IS NULL OR slug = '';
UPDATE courses SET slug = slug || '-' || id WHERE slug IN (SELECT slug FROM courses WHERE slug IS NOT NULL AND slug <> '' GROUP BY slug HAVING COUNT(*) > 1);
CREATE UNIQUE INDEX IF NOT EXISTS courses_slug_key ON courses (slug);
CREATE TABLE IF NOT EXISTS modules (id SERIAL PRIMARY KEY, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, title TEXT NOT NULL, order_index INT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS lessons (id SERIAL PRIMARY KEY, module_id INT REFERENCES modules(id) ON DELETE CASCADE, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', video_url TEXT NOT NULL DEFAULT '', material_url TEXT NOT NULL DEFAULT '', material_name TEXT NOT NULL DEFAULT '', order_index INT NOT NULL DEFAULT 0, is_free_preview BOOLEAN NOT NULL DEFAULT false);
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS attachment_url TEXT NOT NULL DEFAULT '';
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS attachment_name TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS enrollments (id SERIAL PRIMARY KEY, student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, status TEXT NOT NULL DEFAULT 'active', payment_ref TEXT NOT NULL DEFAULT '', amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0, enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(), completed_at TIMESTAMPTZ, UNIQUE (student_id, course_id));
CREATE TABLE IF NOT EXISTS lesson_progress (id SERIAL PRIMARY KEY, student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE, lesson_id INT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, completed_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (student_id, lesson_id));
CREATE TABLE IF NOT EXISTS assignments (id SERIAL PRIMARY KEY, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, lesson_id INT REFERENCES lessons(id) ON DELETE SET NULL, title TEXT NOT NULL, instructions TEXT NOT NULL DEFAULT '', due_at TIMESTAMPTZ, max_score INT NOT NULL DEFAULT 100, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS lesson_id INT REFERENCES lessons(id) ON DELETE SET NULL;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS is_scored BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS max_submissions INT NOT NULL DEFAULT 0;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS required_for_next_lesson BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS module_id INT REFERENCES modules(id) ON DELETE CASCADE;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS required_for_next_module BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS submissions (id SERIAL PRIMARY KEY, assignment_id INT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE, student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE, content TEXT NOT NULL DEFAULT '', file_url TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', score INT, feedback TEXT NOT NULL DEFAULT '', submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(), graded_at TIMESTAMPTZ, UNIQUE (assignment_id, student_id));
CREATE TABLE IF NOT EXISTS submission_history (id SERIAL PRIMARY KEY, submission_id INT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE, content TEXT NOT NULL DEFAULT '', file_url TEXT NOT NULL DEFAULT '', submitted_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS submission_history_submission_idx ON submission_history (submission_id);
CREATE TABLE IF NOT EXISTS quizzes (id SERIAL PRIMARY KEY, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, lesson_id INT REFERENCES lessons(id) ON DELETE SET NULL, title TEXT NOT NULL, pass_pct INT NOT NULL DEFAULT 60, is_final_exam BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS lesson_id INT REFERENCES lessons(id) ON DELETE SET NULL;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS is_final_exam BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS is_scored BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS max_attempts INT NOT NULL DEFAULT 0;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS time_limit INT NOT NULL DEFAULT 0;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS module_id INT REFERENCES modules(id) ON DELETE CASCADE;
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS required_for_next_module BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS quiz_questions (id SERIAL PRIMARY KEY, quiz_id INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE, question TEXT NOT NULL, options JSONB NOT NULL DEFAULT '[]', correct_index INT NOT NULL DEFAULT 0, order_index INT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS quiz_attempts (id SERIAL PRIMARY KEY, quiz_id INT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE, student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE, answers JSONB NOT NULL DEFAULT '[]', score INT NOT NULL DEFAULT 0, total INT NOT NULL DEFAULT 0, passed BOOLEAN NOT NULL DEFAULT false, attempted_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS class_sessions (id SERIAL PRIMARY KEY, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, title TEXT NOT NULL, starts_at TIMESTAMPTZ NOT NULL, join_url TEXT NOT NULL DEFAULT '', recording_url TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS certificates (id SERIAL PRIMARY KEY, student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, code TEXT UNIQUE NOT NULL, issued_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (student_id, course_id));
  `;
  const ddlStatements = ddl.split(';').map((s) => s.trim()).filter(Boolean).map((s) => `${s};`);
  for (const stmt of ddlStatements) {
    try { await localPool.query(stmt); } catch {}
  }
  await localPool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
