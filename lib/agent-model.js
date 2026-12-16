// The site's data, gathered into the one model everything for machines is made from
// (lib/agent-content.js). The build (scripts/agent-layer.mjs) and the /mcp server both use it.
import { PROFILE } from '../src/data/profile.js';
import { PROJECTS, LEADS } from '../src/data/projects.js';
import { EXPERIENCE } from '../src/data/experience.js';
import { SKILL_NODES, SKILL_USED } from '../src/data/skills.js';
import { GROUPS } from '../src/data/certificates.js';
import { BLOG_POSTS } from '../src/data/blog.js';
import { buildModel } from './agent-content.js';

export const model = buildModel({ profile: PROFILE, projects: PROJECTS, leads: LEADS, experience: EXPERIENCE, skills: SKILL_NODES, used: SKILL_USED, certificates: GROUPS, posts: BLOG_POSTS });
