const fs = require('fs');
const os = require('os');

const WINDOWS = 'Windows_NT';
const MACOS = 'Darwin';
const LINUX = 'Linux';

const EMAIL_REGEX = /(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))/;

function searchEmail(str) {
  return EMAIL_REGEX.exec(str);
}

// Returns the path to the user's global .gitconfig for the current OS.
function getGitConfigPath() {
  switch (os.type()) {
    case WINDOWS:
      return `C:\\Users\\${os.userInfo().username}\\.gitconfig`;
    case MACOS:
    case LINUX:
      return `${os.homedir()}/.gitconfig`;
    default:
      return null;
  }
}

// Reads a file and returns its parsed JSON contents, or a fallback on failure.
function readJson(filePath, fallback = {}) {
  try {
    return JSON.parse(fs.readFileSync(filePath));
  } catch (e) {
    return fallback;
  }
}

module.exports = {
  WINDOWS,
  MACOS,
  LINUX,
  EMAIL_REGEX,
  searchEmail,
  getGitConfigPath,
  readJson,
};
