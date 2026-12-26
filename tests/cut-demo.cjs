// Cuts tests/record-demo.cjs footage into one 1080p video. Waiting is cut, or sped up with a label on screen; nothing is reordered
// within a clip and no frame is made up.   OUT=<recording dir> node tests/cut-demo.cjs  → <OUT>/sealed-demo.mp4
const fs = require("fs"), { execFileSync } = require("child_process");
const OUT = process.env.OUT; const m = JSON.parse(fs.readFileSync(`${OUT}/marks.json`)); const FONT = process.env.FONT ?? "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf";
const frames = {}; const load = (n) => (frames[n] ??= JSON.parse(fs.readFileSync(`${OUT}/${n}.json`)));
// [clip, from, to, longest it may run on screen (seconds)]
const cuts = [
  ["seller", m["s.home"], m["s.mint"]], ["seller", m["s.mint"], m["s.minted"], 2.5], ["seller", m["s.minted"], m["s.submit"]],
  ["seller", m["s.submit"], m["s.listed"], 5], ["seller", m["s.verified"], m["s.end"]],
  ["bidder", m["b.open"], m["b.submit"]], ["bidder", m["b.submit"], m["b.placed"], 5], ["bidder", m["b.placed"], m["b.placedEnd"]],
  ["overlay", m["o.stream"], Math.min(m["o.stream"] + 6, m["o.closed"] - 7)], ["overlay", Math.min(m["o.stream"] + 6, m["o.closed"] - 7), m["o.closed"] - 6, 4], ["overlay", m["o.closed"] - 6, m["o.closed"] + 3],
  ["overlay", m["o.closed"] + 3, m["o.sold"] - 1, 4], ["overlay", m["o.sold"] - 1, m["o.end"]],
  ["bidder", m["b.won"], m["b.unseal"]], ["bidder", m["b.unseal"], m["b.delivered"], 4], ["bidder", m["b.delivered"], m["b.end"]],
];
const ENC = ["-r", "30", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p"]; const parts = [];
cuts.forEach(([clip, from, to, max], i) => {
  if (!(to - from > 0.1)) return;
  const all = load(clip); let first = all.findIndex(([t]) => t > from); first = first < 0 ? all.length - 1 : Math.max(0, first - 1);
  const speed = max && to - from > max ? Math.ceil((to - from) / max) : 1; const use = all.slice(first).filter(([t], k) => k === 0 || t < to);
  const list = use.map(([t, f], k) => `file '${OUT}/${f}'\nduration ${((Math.min(use[k + 1]?.[0] ?? to, to) - Math.max(t, from)) / speed).toFixed(4)}`).join("\n") + `\nfile '${OUT}/${use.at(-1)[1]}'\n`;
  fs.writeFileSync(`${OUT}/cut${i}.txt`, list); const out = `${OUT}/part${i}.mp4`; const len = (to - from) / speed;
  const label = speed > 1 ? `,drawtext=fontfile=${FONT}:text='TIME-LAPSE x${speed}':x=w-tw-40:y=96:fontsize=22:fontcolor=0xa78bfa:box=1:boxcolor=0x050505@0.85:boxborderw=12` : "";
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${OUT}/cut${i}.txt`, "-vf", `fps=30,scale=1920:1080:flags=lanczos,setsar=1${label}`, "-t", len.toFixed(3), ...ENC, out]);
  parts.push(out); console.log(clip.padEnd(8), (to - from).toFixed(1).padStart(6), "s →", len.toFixed(1), `x${speed}`);
});
execFileSync("ffmpeg", ["-v", "error", "-y", "-loop", "1", "-i", `${OUT}/end.png`, "-t", "5.5", "-vf", "scale=1920:1080:flags=lanczos,setsar=1,fade=in:0:15", ...ENC, `${OUT}/partend.mp4`]); parts.push(`${OUT}/partend.mp4`);
fs.writeFileSync(`${OUT}/parts.txt`, parts.map((p) => `file '${p}'`).join("\n"));
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${OUT}/parts.txt`, "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${OUT}/sealed-demo.mp4`]);
console.log(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration,size:stream=width,height", "-of", "default=nw=1", `${OUT}/sealed-demo.mp4`]).toString());
