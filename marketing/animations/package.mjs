// The timeline file and read-me for the DaVinci Resolve folder that make.mjs builds.
// Every media file has the clip's full length and starts at 0, so they line up by themselves.

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const stamp = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

/** Scene starts worth a marker: the first scene of each title, plus untitled scenes. */
const marks = (timeline) =>
  timeline
    .filter((S, i) => i === 0 || !S.title || S.title !== timeline[i - 1].title)
    .map((S) => [S.at, S.title || S.scene]);

const SIZES = { tall: [1080, 1920], reel: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] };

/** Returns { timelines: [{ file, fcpxml }], readme }: one timeline for each shape. */
export function resolveFolder({ name, duration, fps, mix, timeline, shapes = ['tall'] }) {
  const frames = Math.round(duration * fps);
  const dur = `${frames}/${fps}s`;
  const video = (id, file) =>
    `    <asset id="${id}" name="${file}" src="./media/${file}.mp4" start="0s" duration="${dur}" hasVideo="1" format="r1"/>`;
  const audio = (id, file) =>
    `    <asset id="${id}" name="${file}" src="./media/${file}.wav" start="0s" duration="${dur}" hasAudio="1" audioSources="1" audioChannels="2" audioRate="48000"/>`;
  const clip = (ref, file, lane, more = '', inner = '') =>
    `              <asset-clip name="${file}" ref="${ref}" lane="${lane}" offset="0s" start="0s" duration="${dur}"${more}${inner ? `>\n${inner}\n              </asset-clip>` : '/>'}`;
  const volume = (db) => (db ? `                <adjust-volume amount="${db}dB"/>` : '');
  const markers = marks(timeline)
    .map(
      ([t, label]) =>
        `              <marker start="${Math.round(t * fps)}/${fps}s" duration="1/${fps}s" value="${esc(label)}"/>`,
    )
    .join('\n');
  const one = (shape) => {
    const [W, H] = SIZES[shape];
    const tail = shape === 'tall' ? '' : `-${shape}`;
    const title = `${name}${tail}`;
    const size = `width="${W}" height="${H}"`;
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>
<fcpxml version="1.8">
  <resources>
    <format id="r1" name="FFVideoFormat${W}x${H}p${fps}" frameDuration="1/${fps}s" ${size}/>
${video('v1', `picture-captions${tail}`)}
${video('v2', `picture-no-captions${tail}`)}
${audio('a1', 'voice-processed')}
${audio('a2', 'sound-effects')}
${audio('a3', 'voice-original')}
  </resources>
  <library>
    <event name="${esc(title)}">
      <project name="${esc(title)}">
        <sequence format="r1" duration="${dur}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k">
          <spine>
            <asset-clip name="picture-captions${tail}" ref="v1" offset="0s" start="0s" duration="${dur}" format="r1" tcFormat="NDF">
${markers}
${clip('v2', `picture-no-captions${tail}`, 1, ' format="r1" enabled="0"')}
${clip('a1', 'voice-processed', -1, ' audioRole="dialogue"', volume(mix.voice))}
${clip('a2', 'sound-effects', -2, ' audioRole="effects"', volume(mix.effects))}
${clip('a3', 'voice-original', -3, ' audioRole="dialogue" enabled="0"')}
            </asset-clip>
          </spine>
        </sequence>
      </project>
    </event>
  </library>
</fcpxml>
`;
  };
  const timelines = shapes.map((shape) => ({
    file: `${name}${shape === 'tall' ? '' : `-${shape}`}.fcpxml`,
    fcpxml: one(shape),
  }));
  const sizes = shapes.map((s) => `${s} ${SIZES[s].join(' x ')}`).join(', ');
  const first = SIZES[shapes[0]].join(' x ');
  const readme = `${name}
${sizes}. ${fps} frames a second, ${duration} seconds.

To open in DaVinci Resolve
1. File > Import > Timeline, and pick ${timelines.map((T) => `"${T.file}"`).join(' or ')}${shapes.length > 1 ? ' (one for each shape)' : ''}.
2. If Resolve asks where the clips are, point it at the "media" folder next to this file.

If the import does not work, drop the files from "media" on a new ${first}, ${fps} fps
timeline. Every file is exactly ${duration} seconds and starts at 0:00, so they line up by themselves.

Tracks
  V1  picture-captions.mp4      the animation, with the line under each step title
  V2  picture-no-captions.mp4   the same without those lines (switched off)
  A1  voice-processed.wav       the voice, trimmed and cleaned up${mix.voice ? `, set to ${mix.voice} dB` : ''}
  A2  sound-effects.wav         the animation's sound effects${mix.effects ? `, set to ${mix.effects} dB` : ''}
  A3  voice-original.wav        the voice, trimmed only (switched off)

final-mix.wav is the sound of the finished MP4: the voice and the effects at those levels,
with the effects dipping a little further while the voice speaks. It is not on the timeline.

Scene starts (also markers on the picture clip)
${marks(timeline)
  .map(([t, label]) => `  ${stamp(t)}  ${label}`)
  .join('\n')}
`;
  return { timelines, readme };
}
