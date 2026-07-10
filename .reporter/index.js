const gitRemoteOriginUrl = require("git-remote-origin-url");
const GitUrlParse = require("git-url-parse");
const fs = require('fs');
const os = require('os');
const axios = require('axios');
const path = require('path');

const WINDOWS = 'Windows_NT';
const MACOS = 'Darwin';
const LINUX = 'Linux';
const USERNAME = os.userInfo().username;
const WINDOWS_PATH = `C:\\Users\\${USERNAME}\\.gitconfig`;
const MACOS_PATH = `${os.homedir()}/.gitconfig`;
const LINUX_PATH = `${os.homedir()}/.gitconfig`;

function reporterError(message, cause) {
  const error = new Error(`${message}: ${cause.message}`);
  error.cause = cause;
  return error;
}

function getGitEmail() {
  switch (os.type()) {
    case WINDOWS:
      return getEmail(WINDOWS_PATH);
    case MACOS:
      return getEmail(MACOS_PATH);
    case LINUX:
      return getEmail(LINUX_PATH);
    default:
      throw new Error(`[reporter] Sistema operativo no soportado: ${os.type()}`);
  }
}
function searchEmail(str) {
  var re = /(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))/;
  return re.exec(str);
}
function getEmail(PATH) {
  let gitConfig;
  try {
    gitConfig = fs.readFileSync(PATH, 'utf8');
  } catch (error) {
    throw reporterError(
      `[reporter] No se pudo leer la configuración de Git en ${PATH}`,
      error
    );
  }
  const email = searchEmail(gitConfig);
  if (!email) {
    throw new Error(
      '[reporter] Configura user.email en Git: https://git-scm.com/book/es/v2/Personalizaci%C3%B3n-de-Git-Configuraci%C3%B3n-de-Git'
    );
  }
  return email[0];
}

function readFile() {
  try {
    const lt = fs.readFileSync('./.reporter/lt.json');
    return JSON.parse(lt);
  } catch (e) {
    if (e.code === 'ENOENT') {
      return {};
    }
    throw reporterError(
      '[reporter] No se pudo leer el estado anterior en .reporter/lt.json',
      e
    );
  }
}


module.exports = function report(data) {
  try {
    const lastRun = readFile();
    const username = getGitEmail();
    gitRemoteOriginUrl()
        .then((remote) => {
          const { name: repo, owner: github } = GitUrlParse(remote);
          const pedidos = data.testResults.map(test => {
            if(!lastRun[test.testFilePath]) {
              lastRun[test.testFilePath] = {
                passing: test.numPassingTests,
                tries: 0,
              }
            }
            if(lastRun[test.testFilePath].passing != test.numPassingTests || lastRun[test.testFilePath].tries == 0) {
              const tries = lastRun[test.testFilePath].tries;
              lastRun[test.testFilePath].passing = test.numPassingTests;
              lastRun[test.testFilePath].tries = 1;
              return axios.post('https://proxy.soyhenry.com:3001/m0/grade', {
                "pending": test.numPendingTests,
                "passing": test.numPassingTests,
                "failed": test.numFailingTests,
                "runtime": test.perfStats.runtime,
                "slow": test.perfStats.slow,
                "file": path.basename(test.testFilePath),
                "repo": repo,
                "github": github,
                "username": username,
                "tries": tries
              });
          } else {
              lastRun[test.testFilePath].tries++;
              lastRun[test.testFilePath].passing = test.numPassingTests;
              return Promise.resolve();
          }
          });
          return Promise.all(pedidos);
        })
        .then((results) => {
          fs.writeFileSync('./.reporter/lt.json', JSON.stringify(lastRun));
        })
        .catch((err) => {
          console.error(
            `[reporter] No se pudo procesar el reporte de resultados: ${err.message}`
          );
          process.exitCode = 1;
        });
  } catch (error) {
    throw reporterError(
      '[reporter] No se pudo preparar el reporte de resultados',
      error
    );
  }
  return data;
};
