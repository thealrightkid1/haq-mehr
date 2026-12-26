// Fetching from the web: http and https only, never this computer or the local network, size and time capped.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';

const blocked = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) {
  blocked.addSubnet(a, n, 'ipv4');
}
const global6 = new net.BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const special6 = new net.BlockList();
for (const [a, n] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]]) special6.addSubnet(a, n, 'ipv6');

export function isPublicAddress(ip) {
  const v = net.isIP(ip);
  if (v === 4) return !blocked.check(ip, 'ipv4');
  return v === 6 && global6.check(ip, 'ipv6') && !special6.check(ip, 'ipv6');
}

export class FetchError extends Error {}
const refuse = () => new FetchError('That address points at this computer or the local network, so it was not opened.');

// Checked at connect time, so a name cannot resolve to one address for the check and another for the request.
function lookup(host, options, callback) {
  dns.lookup(host, { all: true }, (err, list) => {
    if (err) return callback(err);
    if (!list.length || !list.every((a) => isPublicAddress(a.address))) return callback(refuse());
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

function once(url, limit, signal) {
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).get(url, {
      agent: false, lookup, signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Yaad pin fetcher)', 'Accept-Encoding': 'gzip', Accept: '*/*' },
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.destroy();
        return resolve({ location: res.headers.location });
      }
      if (res.statusCode !== 200) {
        res.destroy();
        return reject(Object.assign(new FetchError(`The site answered ${res.statusCode}.`), { status: res.statusCode }));
      }
      const chunks = [];
      let size = 0;
      res.on('data', (c) => {
        size += c.length;
        if (size > limit) req.destroy(new FetchError('That file is too large.'));
        else chunks.push(c);
      });
      res.on('end', () => {
        try {
          let body = Buffer.concat(chunks);
          if (res.headers['content-encoding'] === 'gzip') body = zlib.gunzipSync(body, { maxOutputLength: limit });
          resolve({ body, type: String(res.headers['content-type'] || '') });
        } catch (e) { reject(e); }
      });
      res.on('error', reject);
    });
    req.on('error', reject);
  });
}

export async function safeFetch(address, { limit = 15e6, timeout = 15000 } = {}) {
  const signal = AbortSignal.timeout(timeout);
  let url;
  try { url = new URL(address); } catch { throw new FetchError('That is not a web address.'); }
  for (let hop = 0; hop < 6; hop++) {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new FetchError('Only http and https links work.');
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(host) && !isPublicAddress(host)) throw refuse();
    const res = await once(url, limit, signal);
    if (!res.location) return { ...res, url: url.href };
    url = new URL(res.location, url);
  }
  throw new FetchError('Too many redirects.');
}
