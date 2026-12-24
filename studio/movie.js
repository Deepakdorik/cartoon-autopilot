// Turns the show into one mp4 file inside the browser: H.264 pictures and AAC sound, no other program needed.
const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = n => [n >>> 8 & 255, n & 255], str = s => [...s].map(c => c.charCodeAt(0)), zero = n => new Array(n).fill(0);
const join = parts => { const size = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const box = (name, ...parts) => { const body = join(parts.map(p => p instanceof Uint8Array ? p : Uint8Array.from(p))); return join([Uint8Array.from([...u32(body.length + 8), ...str(name)]), body]); };
const list = nums => { const a = new Uint8Array(nums.length * 4), v = new DataView(a.buffer); nums.forEach((n, i) => v.setUint32(i * 4, n)); return a; };
const MATRIX = [...u32(65536), ...zero(12), ...u32(65536), ...zero(12), ...u32(0x40000000)];

function track(id, kind, k, w, h) {
  const runs = f => { const r = []; for (const s of k.samples) { const v = f(s); if (r.length && r[r.length - 1][1] === v) r[r.length - 1][0]++; else r.push([1, v]); } return r; };
  const dur = k.samples.reduce((a, s) => a + s.dur, 0), movie = Math.round(dur / k.scale * 1000), video = kind === 'vide', times = runs(s => s.dur), keys = k.samples.map((s, i) => s.key ? i + 1 : 0).filter(Boolean);
  const desc = (tag, body) => [tag, 0x80, 0x80, 0x80, body.length, ...body], entry = video
    ? box('avc1', [...zero(6), 0, 1, ...zero(16), ...u16(w), ...u16(h), ...u32(0x480000), ...u32(0x480000), ...zero(4), 0, 1, ...zero(32), 0, 24, 255, 255], box('avcC', k.config), box('colr', [...str('nclx'), 0, 1, 0, 1, 0, 1, 0]))
    : box('mp4a', [...zero(6), 0, 1, ...zero(8), 0, 2, 0, 16, ...zero(4), ...u32(k.scale * 65536)], box('esds', [0, 0, 0, 0, ...desc(3, [0, 1, 0, ...desc(4, [0x40, 0x15, 0, 0, 0, ...u32(192000), ...u32(192000), ...desc(5, [...k.config])]), ...desc(6, [2])])]));
  return offset => { let at = offset; const offs = k.chunks.map(c => { const o = at; void o; return c.at + offset; }); void at;
    return box('trak', box('tkhd', [0, 0, 0, 3, ...zero(8), ...u32(id), ...zero(4), ...u32(movie), ...zero(8), 0, 0, 0, 0, video ? 0 : 1, 0, 0, 0, ...MATRIX, ...u32((video ? w : 0) * 65536), ...u32((video ? h : 0) * 65536)]),
      box('mdia', box('mdhd', [...zero(12), ...u32(k.scale), ...u32(dur), 0x55, 0xc4, 0, 0]), box('hdlr', [...zero(8), ...str(kind), ...zero(12), ...str(video ? 'Video' : 'Sound'), 0]),
        box('minf', video ? box('vmhd', [0, 0, 0, 1, ...zero(8)]) : box('smhd', zero(8)), box('dinf', box('dref', [...zero(4), ...u32(1)], box('url ', [0, 0, 0, 1]))),
          box('stbl', box('stsd', [...zero(4), ...u32(1)], entry), box('stts', [...zero(4), ...u32(times.length)], list(times.flat())), video ? box('stss', [...zero(4), ...u32(keys.length)], list(keys)) : new Uint8Array(0),
            box('stsc', [...zero(4), ...u32(k.chunks.length)], list(k.chunks.flatMap((c, i) => [i + 1, c.count, 1]))), box('stsz', [...zero(8), ...u32(k.samples.length)], list(k.samples.map(s => s.data.length))), box('stco', [...zero(4), ...u32(offs.length)], list(offs)))))); };
}

export async function makeMovie(show, sound, end, note, fps = 30, W = 1080, H = 1920) {
  const video = { scale: fps * 1000, samples: [], chunks: [] }, audio = { scale: 48000, samples: [], chunks: [] }; let bad = null; const frames = Math.round(end * fps);
  const take = (k, dur) => (c, meta) => { const data = new Uint8Array(c.byteLength); c.copyTo(data); if (meta?.decoderConfig?.description && !k.config) k.config = new Uint8Array(meta.decoderConfig.description.slice ? meta.decoderConfig.description.slice(0) : meta.decoderConfig.description); k.samples.push({ data, key: c.type === 'key', dur }); };
  const ve = new VideoEncoder({ output: take(video, 1000), error: e => { bad = e; } }); ve.configure({ codec: 'avc1.640028', width: W, height: H, framerate: fps, bitrate: 7e6, bitrateMode: 'variable', latencyMode: 'realtime', avc: { format: 'avc' } });
  const rest = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  for (let i = 0; i < frames; i++) { if (bad) throw bad; show.draw(i / fps); const f = new VideoFrame(show.canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); ve.encode(f, { keyFrame: i % 60 === 0 }); f.close(); while (ve.encodeQueueSize > 4) await rest(); if (i % 10 === 0) { note(i / frames); await rest(); } }
  await ve.flush(); ve.close();
  const ae = new AudioEncoder({ output: take(audio, 1024), error: e => { bad = e; } }); ae.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 });
  const [l, r] = [0, 1].map(c => sound.getChannelData(c)); for (let i = 0; i < l.length; i += 4800) { const n = Math.min(4800, l.length - i), d = new Float32Array(n * 2); d.set(l.subarray(i, i + n)); d.set(r.subarray(i, i + n), n); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d }); ae.encode(a); a.close(); }
  await ae.flush(); ae.close(); if (bad) throw bad;
  // half a second of each, one after the other
  const body = []; let at = 0, vi = 0, ai = 0; const put = (k, from, to) => { if (to <= from) return; k.chunks.push({ at, count: to - from }); for (const s of k.samples.slice(from, to)) { body.push(s.data); at += s.data.length; } };
  for (let half = 1; vi < video.samples.length || ai < audio.samples.length; half++) { const v = Math.min(video.samples.length, half * fps / 2), a = Math.min(audio.samples.length, Math.round(half * 24000 / 1024)); put(video, vi, v); put(audio, ai, a); vi = v; ai = a; }
  const tracks = [track(1, 'vide', video, W, H), track(2, 'soun', audio)], ftyp = box('ftyp', [...str('isom'), 0, 0, 2, 0, ...str('isomiso2avc1mp41')]), moov = o => box('moov', box('mvhd', [...zero(12), ...u32(1000), ...u32(Math.round(end * 1000)), ...u32(65536), 1, 0, ...zero(10), ...MATRIX, ...zero(24), ...u32(3)]), ...tracks.map(t => t(o)));
  const start = ftyp.length + moov(0).length + 8, data = [ftyp, moov(start), Uint8Array.from([...u32(at + 8), ...str('mdat')]), ...body];
  return new Blob(data, { type: 'video/mp4' });
}
