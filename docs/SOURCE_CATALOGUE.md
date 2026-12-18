# Job Data Source Catalogue

All sources below were live-probed directly before classification. No unverified endpoint is marked as working.

## 1. Integrated Free Sources (No API Key Required)

### Job Portals, Open-Source & News Feeds
| Name | Endpoint | Format | Coverage | Attribution / Terms | Status |
|---|---|---|---|---|---|
| **Arbeitnow** | `https://www.arbeitnow.com/api/job-board-api` | JSON (paginated) | Germany, UK, EU, Remote | Link back to Arbeitnow | Integrated |
| **Himalayas** | `https://himalayas.app/jobs/api` | JSON (paginated) | Worldwide (country restrictions) | Link attribution | Integrated |
| **RemoteOK** | `https://remoteok.com/api` | JSON | Worldwide Remote | Attribution & direct link required | Integrated |
| **Jobicy v2** | `https://jobicy.com/api/v2/remote-jobs` | JSON | Worldwide Remote | Attribution | Integrated |
| **Remotive** | `https://remotive.com/api/remote-jobs` | JSON | Worldwide Remote | Canonical URL attribution; <=4 calls/day | Integrated |
| **We Work Remotely** | `https://weworkremotely.com/remote-jobs.rss` | RSS 2.0 XML | Worldwide Remote | Retain original links | Integrated |
| **Working Nomads** | `https://www.workingnomads.com/api/exposed_jobs/` | JSON | Worldwide Remote | Attribution | Integrated |
| **Landing.jobs** | `https://landing.jobs/api/v1/jobs.json` | JSON | Portugal, Germany, EU, Remote | Attribution | Integrated |
| **Hacker News (Who is Hiring)** | `https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring` | JSON | Worldwide Startups, Internships, Freelance | Source attribution | Integrated |
| **Hacker News (YC Job Stories)** | `https://hacker-news.firebaseio.com/v0/jobstories.json` | JSON | USA, Worldwide Startups | Source attribution | Integrated |
| **Python.org Jobs** | `https://www.python.org/jobs/feed/rss/` | RSS 2.0 XML | Worldwide Python / OSS | PSF attribution | Integrated |
| **GolangProjects** | `https://www.golangprojects.com/rss.xml` | RSS 2.0 XML | Worldwide Go | Source attribution | Integrated |
| **WordPress.net Jobs** | `https://jobs.wordpress.net/feed/` | RSS 2.0 XML | Worldwide Full-time / Part-time / Freelance | Source attribution | Integrated |

### Reusable Public ATS Connectors
| ATS Provider | Endpoint Template | Format | Notes |
|---|---|---|---|
| **Greenhouse** | `https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true` | JSON | Unauthenticated public Job Board API |
| **Lever** | `https://api.lever.co/v0/postings/{token}?mode=json` | JSON | Unauthenticated public Postings API |
| **Ashby** | `https://api.ashbyhq.com/posting-api/job-board/{token}?includeCompensation=true` | JSON | Public API with compensation metadata |
| **SmartRecruiters** | `https://api.smartrecruiters.com/v1/companies/{token}/postings` | JSON | Public company postings API |
| **Recruitee** | `https://{token}.recruitee.com/api/offers/` | JSON | Public JSON offers endpoint |
| **Personio** | `https://{token}.jobs.personio.de/xml` | XML | Public XML feed when enabled by company |
| **Teamtailor** | `https://{token}.teamtailor.com/jobs.rss` | RSS 2.0 XML | Public RSS career feed |
| **Breezy HR** | `https://{token}.breezy.hr/json` | JSON | Public JSON portal feed |

## 2. Tested But Not Integrated
- **DevITjobs UK / SwissDevJobs / GermanTechJobs** (`/api/jobsLight`): Live probe returned SPA HTML shell (`UK`/`CH`/`DE`) or HTTP `403` (`US`). Not integrated.
- **Workable** (`apply.workable.com/api/v1/widget/accounts/...` and `v3/accounts/.../jobs`): `v1` returned `404` and `v3` returned empty results on tested accounts. Not integrated.

## 3. Requires Registration / API Key
- **USAJOBS** (`data.usajobs.gov/api/search`): Free US government feed; requires developer registration for `Authorization-Key`.
- **The Muse** (`themuse.com/api/public/jobs`): Live probe returned `403` without registered API key.
- **Bundesagentur für Arbeit** (`rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs`): Live probe returned `403`; requires client authorization.
- **ReliefWeb v2** (`api.reliefweb.int/v2/jobs`): Live probe returned `403` requiring pre-approved `appname` registration.
- **Adzuna** (`api.adzuna.com/v1/api/jobs/{country}/search/1`): Requires `app_id` and `app_key`.

## 4. Requires Permission (Aggregation/Redistribution Restricted)
- **LinkedIn**, **Indeed**, **Wellfound**: Terms prohibit unauthorized automated scraping and redistribution without partner permission.

## 5. Unavailable / Discontinued
- **ReliefWeb v1** (`api.reliefweb.int/v1/jobs`): Live probe returned HTTP `410 Gone`.
- **GitHub Jobs** & **Stack Overflow Jobs**: Discontinued.
