'use strict';
// The release notes shown inside the app, read from the GitHub releases.
// The last copy is kept so they can still be read without a connection.
const { app, net } = require('electron');
const fs = require('fs');
const path = require('path');

const REPO = 'siddreddy07/mech-click';
const FRESH_FOR = 10 * 60 * 1000;

// Release notes as plain lines, without GitHub's links and Markdown marks.
function parseNotes(body) {
  return String(body || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/full changelog|^#|^<!--/i.test(line))
    .map((line) => line
      .replace(/^[-*+]\s+/, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\s+by @\S+ in \S+$/, '')
      .replace(/\[skip ci\]/gi, '')
      .replace(/[*`]/g, '')
      .trim())
    .filter((line) => line && !/^https?:\/\/\S+$/.test(line));
}

// Withdrawn releases (drafts and pre-releases) are left out.
const parseReleases = (list) => list
  .filter((r) => r && !r.draft && !r.prerelease && r.tag_name)
  .map((r) => ({
    version: String(r.tag_name).replace(/^v/, ''),
    date: String(r.published_at || ''),
    notes: parseNotes(r.body),
  }));

function createChangelog() {
  let fetchedAt = 0;
  const file = () => path.join(app.getPath('userData'), 'changelog.json');

  function saved() {
    try {
      const list = JSON.parse(fs.readFileSync(file(), 'utf8'));
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  // { releases, offline }
  async function get(force = false) {
    if (!force && Date.now() - fetchedAt < FRESH_FOR) return { releases: saved(), offline: false };
    try {
      const response = await net.fetch(`https://api.github.com/repos/${REPO}/releases?per_page=20`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
      const releases = parseReleases(await response.json());
      fetchedAt = Date.now();
      try {
        fs.writeFileSync(file(), JSON.stringify(releases));
      } catch (err) {
        console.warn('Could not keep the release notes:', err.message);
      }
      return { releases, offline: false };
    } catch (err) {
      console.warn('Could not load the release notes:', err.message);
      return { releases: saved(), offline: true };
    }
  }

  return { get };
}

module.exports = { createChangelog, parseNotes, parseReleases };
