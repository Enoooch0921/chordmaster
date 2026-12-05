import { AppLanguage } from '../types';

export interface InfoSection {
  title: string;
  description: string;
  bullets: string[];
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  bullets: string[];
}

export const APP_NAME = 'ChordMaster';
export const APP_VERSION = __APP_VERSION__;
export const APP_GITHUB_URL = 'https://github.com/Enoooch0921/chordmaster';

const localizedMeta: Record<AppLanguage, {
  aboutSections: InfoSection[];
  helpSections: InfoSection[];
  changelogEntries: ChangelogEntry[];
}> = {
  en: {
    aboutSections: [
      {
        title: 'What It Is',
        description: 'Keep chord charts, Nashville numbers, relative jianpu, absolute jianpu, and song structure in one workflow.',
        bullets: [
          'Built for worship teams, pop rehearsal charts, teaching handouts, and quick transposition work.',
          'The editor and sheet preview stay in sync so layout issues, navigation markers, and section colors are visible while you type.',
          'Supports regular chord display, Nashville number display, fixed-do 1=C jianpu, and section-based key changes.'
        ]
      },
      {
        title: 'Storage & Backup',
        description: 'Your Song Library is stored in the current browser by default, which is fast, but backup is still recommended.',
        bullets: [
          'Export Song Library JSON for backup or device-to-device transfer.',
          'Export PDF directly for rehearsal or live use, with preview zoom, section key markers, and print-oriented layout refinements.',
          'Older songs are sanitized on load/import so legacy data has a better chance of opening correctly in newer builds.'
        ]
      }
    ],
    helpSections: [
      {
        title: 'Quick Start',
        description: 'Create a song first, then use the Song Library on the left and the preview on the right to confirm the result.',
        bullets: [
          'Create a song with `New Song`, then click its title, chords or notation in the preview to edit.',
          'Use the top bar to change Key, Capo, 123 Nashville numbers, fixed-do jianpu, and PDF export.',
          'Use the Song Library to search, duplicate, delete, import, or export the full library.'
        ]
      },
      {
        title: 'Fast Entry',
        description: 'Common rehearsal entry flows have been streamlined for speed.',
        bullets: [
          'New bars start empty; click a chord or notation area in the sheet to begin entry.',
          'In chord entry, Tab or Space moves to the next beat; Enter moves to the next bar.',
          'Common section names such as Count-In, Verse, Chorus, Turnaround, Breakdown, Bridge, and Interlude are ready to use.',
          'Sections can define their own key changes, and later sections can inherit those changes automatically.'
        ]
      },
      {
        title: 'Chart playback & lyrics',
        description: 'Follow the same song from the chart into the lyrics.',
        bullets: [
          'Press Play on the chart. Select the space in a measure to start there. Choose map order in playback settings for a saved arrangement.',
          'Switch between chart and lyrics to keep the chords playing. Use Stop in either view.',
          'Start Sing along from the lyrics. Close the lyrics to follow the same beat on the chart. Tap a section once to queue it at the section end. Tap it again to jump immediately.'
        ]
      },
      {
        title: 'Reference Practice',
        description: 'Each song can keep band and vocal YouTube references for rehearsal.',
        bullets: [
          'Store a YouTube URL, reference key, and BPM for both the band version and vocal version.',
          'Open the mini player from song view, setlist preview, or Performance Mode without leaving the chart.',
          'Use play/pause, seek buttons, BPM-based speed controls, key-difference display, and TAP tempo for practice.'
        ]
      },
      {
        title: 'Preview & Export',
        description: 'The right-side preview is designed for layout verification before printing or PDF export.',
        bullets: [
          'Use zoom and pan to inspect the sheet, and click chords or notation to edit directly.',
          '`Export JSON` is recommended for regular backup.',
          '`Export PDF` exports the current preview directly to PDF.'
        ]
      }
    ],
    changelogEntries: [
      {
        version: APP_VERSION,
        date: '2026-12-05',
        title: 'Quieter cloud refresh notices',
        bullets: ['After three consecutive background refresh failures, a brief notice appears once. The app keeps the current content and continues retrying.']
      },
      {
        version: '26.12.13',
        date: '2026-12-05',
        title: 'Developer administrator visibility',
        bullets: ['Team owners can hide a developer administrator from other members’ team and sharing directories.']
      },
      {
        version: '26.12.12',
        date: '2026-12-05',
        title: 'Appoint a developer tester as team administrator',
        bullets: ['Team owners can change a developer tester to a team administrator from Special access records.']
      },
      {
        version: '26.12.11',
        date: '2026-12-05',
        title: 'Use the full width of unlabeled measures',
        bullets: ['Only the measure that displays a voice name reserves space for it.']
      },
      {
        version: '26.12.10',
        date: '2026-12-05',
        title: 'Remove blank voice-label space',
        bullets: ['A system without voice names uses the full measure width for notation.']
      },
      {
        version: '26.12.9',
        date: '2026-12-05',
        title: 'Voice labels and rhythm alignment',
        bullets: [
          'The default main voice label appears at its first multivoice measure. Clear the label to hide it on the chart.',
          'Rhythm notes line up with the chord or rest on the same beat.'
        ]
      },
      {
        version: '26.12.8',
        date: '2026-12-05',
        title: 'Play directly from the chart',
        bullets: [
          'Press Play to start at the beginning or at the measure you select. On an editable chart, selecting a chord opens its editor and stops playback.',
          'Developer testers can open a read-only team directory. The team owner can grant access to project and setlist assignments and pending invitation status.'
        ]
      },
      {
        version: '26.12.7',
        date: '2026-12-05',
        title: 'Team permissions and ownership',
        bullets: [
          'Open the permissions dashboard to manage people, projects and setlists.',
          'The team owner can rename the team, transfer ownership to a team administrator or review and confirm team deletion.'
        ]
      },
      {
        version: '26.12.6',
        date: '2026-12-05',
        title: 'Project, setlist and song library roles',
        bullets: [
          'Project pages show the project name in the header and identify the destination on the back button.',
          'Manage song library access in the team directory. Assign project and setlist managers in Members and permissions.',
          'Promoting a project manager replaces direct appointments on its setlists. Other projects and library access stay independent.',
          'Setlist managers can select and order songs and change the key, version and performance notes for each occurrence.'
        ]
      },
      {
        version: '26.12.5',
        date: '2026-12-04',
        title: 'Team administrators can manage shared setlists',
        bullets: [
          'Opening a setlist or project belonging to your team now uses your team administrator or owner access, including from a shared link or your personal workspace.',
          'Team administrators and owners can appoint project managers in Members and permissions.'
        ]
      },
      {
        version: '26.12.4',
        date: '2026-12-04',
        title: 'Setlist and project role names',
        bullets: [
          'Member lists, role menus and notifications now name the setlist or project role. The member list also explains which permissions apply in each workspace.'
        ]
      },
      {
        version: '26.12.3',
        date: '2026-12-04',
        title: 'Project and setlist members',
        bullets: [
          'In a setlist, see who joined it directly and who has access through the project.',
          'In a project, see which setlists each member can access and their role in each. Members with overlapping access appear once.',
          'Team owners and administrators appear on every team project and setlist. Their roles apply to the whole team.'
        ]
      },
      {
        version: '26.12.2',
        date: '2026-12-04',
        title: 'Automatic retries for team drafts',
        bullets: [
          'After a temporary save failure, ChordMaster keeps your team draft on this device and checks the cloud copy before retrying. Conflicting edits stay available for review.',
          'Open Sync history on this device to see when a save failed, the reason, and any error code returned by the server.'
        ]
      },
      {
        version: '26.12.1',
        date: '2026-12-04',
        title: 'Team setlist saves',
        bullets: [
          'Edits to an existing setlist are sent directly for saving. If the server is busy and the write has not started, ChordMaster rechecks the setlist before one retry.',
          'Local draft and cloud sync now show separate results. If a cloud save fails, the status shows what to do next.',
          'Web releases now use the year, month, and release number within that month. Each month starts with release 1.'
        ]
      },
      {
        version: '0.12.104',
        date: '2026-12-04',
        title: 'Keep team drafts when updating',
        bullets: [
          'Update Now keeps unsaved team edits on this device before reloading. After reopening, restore the draft and select Save Changes to upload it.',
          'If the draft cannot be stored on this device, the page stays open with your edits.'
        ]
      },
      {
        version: '0.12.103',
        date: '2026-12-04',
        title: 'Clearer notation shortcut hints',
        bullets: [
          'Hover over or focus a function key to see its simplest shortcut, including rhythm accent and editor close controls.',
          'Press / in the rests and symbols picker to insert a beat slash. Timing arrow hints show their shortcuts and explain when a chord needs to be selected.'
        ]
      },
      {
        version: '0.12.102',
        date: '2026-12-04',
        title: 'Share songs from your personal library',
        bullets: [
          'Share one song from its menu, or select up to 100 songs for one link.',
          'Recipients can preview the charts, sign in to import them, and choose how to handle previously imported songs.'
        ]
      },
      {
        version: '0.12.101',
        date: '2026-12-03',
        title: 'Notation shortcuts and rhythm selection',
        bullets: [
          'Hover over or focus a function key to see its shortcut. Chord rests, rhythm and jianpu share duration keys.',
          'Moving left into the previous bar selects its last rhythm note or rest. Duration edits keep that event selected.',
          'Fill remaining slashes starts at the selected beat if it is empty and skips occupied beats.',
          'Save Tempo appears after a BPM change. Chord playback continues across chart refreshes when the playback content stays the same.'
        ]
      },
      {
        version: '0.12.100',
        date: '2026-12-03',
        title: 'Chord playback follows the written rhythm',
        bullets: ['The piano plays the written attacks and rests in the main rhythm line, including chords anticipated across a barline.']
      },
      {
        version: '0.12.99',
        date: '2026-12-03',
        title: 'Save BPM from Drummer Mode',
        bullets: ['Adjust the metronome, then choose Save Tempo to store the BPM on the active song’s setlist chart.']
      },
      {
        version: '0.12.98',
        date: '2026-12-03',
        title: 'Hide empty pickup lanes',
        bullets: ['An empty pickup shows a small Edit Pickup button in the preview. The notation lane appears when you edit it.']
      },
      {
        version: '0.12.97',
        date: '2026-12-03',
        title: 'Pickup beams and shared credits',
        bullets: ['Pickup underlines follow the beats leading into the first full measure. Names shared by version and multi-person translation credits appear once.']
      },
      {
        version: '0.12.96',
        date: '2026-12-03',
        title: 'Display matching song credits once',
        bullets: ['Matching version and translation credits appear once in the song library, setlist summaries, and lyrics sheets.']
      },
      {
        version: '0.12.95',
        date: '2026-12-03',
        title: 'Fit a fifth bar on the previous line',
        bullets: ['Open Bar actions on the fifth bar and choose Fit on previous line. The fourth and fifth bars share the last slot and can be separated again.']
      },
      {
        version: '0.12.94',
        date: '2026-12-03',
        title: 'Fix typing chord accidentals',
        bullets: ['Enter chords such as 6b and F#m7b5 one key at a time. A flat sign stays with the chord being edited.']
      },
      {
        version: '0.12.93',
        date: '2026-12-03',
        title: 'Choose a position for each chord',
        bullets: ['Select a beat position before entering another chord. Press & or open the beat subdivision controls to use the second half of the beat.']
      },
      {
        version: '0.12.92',
        date: '2026-12-03',
        title: 'Thicker metronome beat bars',
        bullets: ['The two beat bars are slightly thicker, with the original spacing between them.']
      },
      {
        version: '0.12.91',
        date: '2026-12-03',
        title: 'Drummer metronome controls',
        bullets: [
          'Audio notices sit above the metronome controls. You can retry playback, tap the tempo or change songs while a notice is visible.',
          'Each beat cycles through accent, silent and regular. Beats previously set to soft now use the regular level.'
        ]
      },
      {
        version: '0.12.90',
        date: '2026-12-03',
        title: 'Connect the AI you use',
        bullets: [
          'Follow the setup for Claude, ChatGPT, Codex, Gemini, Perplexity or another remote MCP client, then test your connection and check which changes you can propose.'
        ]
      },
      {
        version: '0.12.89',
        date: '2026-12-03',
        title: 'Setlists in AI project search',
        bullets: [
          'Project listings include session setlists, unassigned setlists and active setlist counts.',
          'The AI guide walks through performance keys, tempos, song order and confirming changes.'
        ]
      },
      {
        version: '0.12.88',
        date: '2026-12-03',
        title: 'Project overviews and chart destinations',
        bullets: [
          'AI project overviews show projects, session setlists and unassigned setlists by personal or team library.',
          'Chart drafts from photos or PDFs can target a named team library. When you leave the destination open, the draft uses your personal library for review.'
        ]
      },
      {
        version: '0.12.87',
        date: '2026-12-03',
        title: 'My AI prompts and connection steps',
        bullets: [
          'My AI includes ChatGPT web and Codex setup steps and example requests for your selected personal or team library.',
          'Personal library owners can propose charts, setlists and projects. Multi-team administrators specify the team for edits and see the destination before confirming.',
          'Two windows opening the personal workspace during first sign-in use the same library.'
        ]
      },
      {
        version: '0.12.86',
        date: '2026-12-02',
        title: 'AI review for projects, setlists and charts',
        bullets: [
          'Once the site is configured for AI connections, sign in and open My AI connections and drafts from your account menu to get the MCP URL and manage connections.',
          'Team owners and administrators can ask AI to propose project and setlist changes, reorder songs, and set performance BPM and Key in teams they manage. Review and confirm changes in ChordMaster to save them.',
          'Your AI can prepare editable charts from photos, PDFs, recordings or YouTube excerpts it can read or listen to. With draft submission enabled, review and save a chart to your personal library or to a team library you manage.',
          'If a setlist has a newer AI arrangement when you reconnect, your offline draft is kept for review.'
        ]
      },
      {
        version: '0.12.85',
        date: '2026-12-02',
        title: 'Modulation labels and single-line pagination',
        bullets: [
          'Chart headers show Cm to Eb correctly and preserve the key labels when transposing or using a capo.',
          'Single-line charts fit music and blank staves above the footer in preview and print.'
        ]
      },
      {
        version: '0.12.84',
        date: '2026-12-02',
        title: 'Mobile entry and pickup slurs',
        bullets: [
          'On phones, audition and key menus open inside the input keyboard, keeping the score in view.',
          'A jianpu slur from a pickup into the first full bar meets at the barline. Section titles update after Chinese input composition finishes.'
        ]
      },
      {
        version: '0.12.83',
        date: '2026-12-02',
        title: 'New song names',
        bullets: [
          'New songs use the first available name in the sequence New Song, New Song 2 and so on. The size of the library and older numbered titles do not affect that sequence.'
        ]
      },
      {
        version: '0.12.82',
        date: '2026-12-02',
        title: 'Jianpu voice cursor',
        bullets: [
          'The jianpu pointer follows the active voice, including empty beats, rests and sustain dashes. Tap a secondary voice in a pickup to edit that voice directly.'
        ]
      },
      {
        version: '0.12.81',
        date: '2026-12-02',
        title: 'Rhythm entry pointer',
        bullets: [
          'The rhythm entry pointer aligns with the selected notehead or rest. Empty positions mark where the next note will be inserted, including in pickups and the active rhythm voice.'
        ]
      },
      {
        version: '0.12.80',
        date: '2026-12-02',
        title: 'Score entry keyboards',
        bullets: [
          'Chord, rhythm and jianpu keyboards share their editing controls. Keep the score in view on a phone while entering notes, moving the cursor, copying, pasting or deleting.',
          'Split beat and the root mode switch now describe their actions. Bar input stays on one line, and a chord quality such as sus can be deleted with one tap after entering it from a key.',
          'Move between rhythm events or jianpu notes using the same navigation controls. Press T to toggle a rhythm tie or a jianpu slur. Select both endpoints of a jianpu phrase, or switch directly between fixed-do and movable-do input.'
        ]
      },
      {
        version: '0.12.79',
        date: '2026-12-01',
        title: 'Quarter-beat push arrow',
        bullets: [
          'Choose the quarter-beat push in Articulation. A D written on beat 2 stays there in the chart and sounds on 1a during bar playback.'
        ]
      },
      {
        version: '0.12.78',
        date: '2026-11-29',
        title: 'Offline drafts and reconnecting',
        bullets: [
          'Offline team edits stay in a local draft. After reconnecting, Save Changes checks the current team role and setlist assignments before uploading.',
          'Shared setlist changes that had not been sent before disconnecting are never replayed on reconnect.'
        ]
      },
      {
        version: '0.12.77',
        date: '2026-11-29',
        title: 'Shared setlist editing after access changes',
        bullets: [
          'An open shared song editor continues to check access. Viewers return to the chart and members who lose all access return to the list.',
          'Shared song information, tempo, key, map and ordering cannot be saved after a concurrent downgrade or removal commits.',
          'Undo and redo respect current shared-setlist access. A denied write refreshes access right away.'
        ]
      },
      {
        version: '0.12.76',
        date: '2026-11-29',
        title: 'Leaving shared setlists and projects',
        bullets: [
          'Leave a direct setlist grant or a project grant separately. Stay on the same song while another grant still allows access.',
          'Return to the list when the open shared setlist is no longer accessible.',
          'Stopping sharing revokes the corresponding invitations and memberships while keeping personal Capo preferences.'
        ]
      },
      {
        version: '0.12.75',
        date: '2026-11-28',
        title: 'Shared song order and personal preferences',
        bullets: [
          'Shared setlist managers can move songs up or down from the song row menu and undo the change.',
          'Shared setlist bar numbers are remembered per account. Saved personal Capo values load when reopening the setlist.',
          'Personal Capo values can only be saved for songs in a setlist the viewer can access.'
        ]
      },
      {
        version: '0.12.74',
        date: '2026-11-28',
        title: 'Shared setlist and project permissions',
        bullets: [
          'Shared setlist managers can edit the service BPM from the song row or toolbar. The entered value stays in the picker if the save fails.',
          'Viewing, changing, and removing project members use the same permissions. Archived shared setlists are marked view only.'
        ]
      },
      {
        version: '0.12.73',
        date: '2026-11-28',
        title: 'Key and tempo for chart playback',
        bullets: [
          'Adjust the key in semitones and set the BPM from the chart’s playback settings.',
          'Chart playback and sing-along share temporary settings for the same song. Stopping or finishing restores the song’s settings.'
        ]
      },
      {
        version: '0.12.72',
        date: '2026-11-28',
        title: 'Common sections in the song map',
        bullets: [
          'Insert Intro, High Praise, and other common performance cues at the selected position in the song map.'
        ]
      },
      {
        version: '0.12.71',
        date: '2026-11-28',
        title: 'Shared setlist song settings and credits',
        bullets: [
          'Identical writing, composition, and translation credits appear once on the chart.',
          'Shared setlist managers can edit the service song map and song information from Song settings.'
        ]
      },
      {
        version: '0.12.70',
        date: '2026-11-28',
        title: 'Beat placement and review note actions',
        bullets: [
          'Bars with inferred beat positions show their chords directly. A prompt appears only when the timing needs review.',
          'Right-click a review note or press and hold it on a touchscreen to choose Delete note. Undo restores the note.'
        ]
      },
      {
        version: '0.12.69',
        date: '2026-11-27',
        title: 'Score entry and manual review',
        bullets: [
          'Mark a song reviewed with the checkbox beside its title. Drag a review question off the sheet to remove it and keep the surrounding performance cues.',
          'Nudge chords across bars with Option/Alt and the arrow keys. Enter rhythms with numbers, adjust durations with plus or minus, and opt in to hearing jianpu notes as you enter them.',
          'Add common band cues from the text editor. Select measures and press Command+D or Ctrl+D to duplicate the group, with one-step undo.'
        ]
      },
      {
        version: '0.12.68',
        date: '2026-11-27',
        title: 'Preserve the clipboard when dragging chords',
        bullets: ['Dragging a chord between bars in Safari now preserves the clipboard. After dropping the chord, press Command+C to copy a bar.']
      },
      {
        version: '0.12.67',
        date: '2026-11-27',
        title: 'Drag chords between beats and bars',
        bullets: ['Drag a chord from 3& onto beat 3 or 4, or into another bar. Dropping onto another chord keeps both in place. Drag a chord to the trash to delete it and use Undo to restore it.']
      },
      {
        version: '0.12.66',
        date: '2026-11-26',
        title: 'Move chords and review matching bars',
        bullets: ['Drag a chord left or right to change its beat. Review suggested positions once for pending bars in the same song with the same key, meter, and chord sequence.']
      },
      {
        version: '0.12.65',
        date: '2026-11-26',
        title: 'Remove selected songs and use refreshed controls',
        bullets: [
          'Choose Select to remove in a setlist, check each song, then remove the selection. Songs stay in the library and you can undo the batch.',
          'Confirmation and rename dialogs stay in the app, including confirmation over the team management dialog.',
          'Refined feedback for menus, notifications and dialogs, plus improvements to dark mode, shortcut search, song maps and mobile forms.'
        ]
      },
      {
        version: '0.12.64',
        date: '2026-11-26',
        title: 'Offbeat chord entry',
        bullets: ['The chord keyboard shows downbeats by default. Press & to add a second chord on the same beat, or tap &+ on touchscreens. Open the position menu for e and a.']
      },
      {
        version: '0.12.63',
        date: '2026-11-22',
        title: 'One action for PDF export',
        bullets: ['On phones and tablets, exported charts and setlists have a single Open or download PDF action. Use the system file menu to share the attachment to LINE or another app.']
      },
      {
        version: '0.12.62',
        date: '2026-11-22',
        title: 'Send a PDF attachment from a phone or tablet',
        bullets: ['In the iPhone or iPad Home Screen app, tap Open or download PDF, then More below the filename to choose a receiving app. In Safari, download the PDF and share it from Files to LINE or another app.']
      },
      {
        version: '0.12.61',
        date: '2026-11-22',
        title: 'Share an exported PDF on iPad',
        bullets: ['In iPad Safari or the Home Screen app, tap Share PDF after exporting a chart or setlist. If your messaging app is missing, open the PDF preview, tap Share, then choose PDF under Options.']
      },
      {
        version: '0.12.60',
        date: '2026-11-20',
        title: 'Switch teams when storage is full',
        bullets: ['Open a cached library read-only during a server outage. When the server is available, ChordMaster verifies access and reloads the selected library.']
      },
      {
        version: '0.12.59',
        date: '2026-11-20',
        title: 'Update the app while reconnecting',
        bullets: ['Install a ready web update while sign-in or library loading is waiting. After a temporary failure, the app retries opening the library and syncing queued personal edits.']
      },
      {
        version: '0.12.58',
        date: '2026-11-19',
        title: 'Keep your session when the server is busy',
        bullets: ['If renewal times out, ChordMaster keeps your account and retries while open or when you return. On startup you can read a previously cached library while reconnecting.']
      },
      {
        version: '0.12.57',
        date: '2026-11-19',
        title: 'Adjust the key and tempo during practice',
        bullets: ['Open Practice settings to transpose by semitones or change BPM while singing. Stopping restores the song or setlist settings.']
      },
      {
        version: '0.12.56',
        date: '2026-11-18',
        title: 'Follow practice on the chart',
        bullets: ['Switch between lyrics and chart at the current beat. Keyboard shortcuts are searchable, and the guide and About page have been redesigned.']
      },
      {
        version: '0.12.55',
        date: '2026-11-18',
        title: 'Section controls in focused reading',
        bullets: ['Queue a section directly from the toolbar and keep playing when entering or leaving focus. Chord playback continues between the chart and lyrics. Joined setlists omit original key and capo from song summaries.']
      },
      {
        version: '0.12.54',
        date: '2026-11-18',
        title: 'Practice on the reading page',
        bullets: ['Sing along in the original lyrics layout. Practice follows written D.S. and Coda signs or a saved map with section assignments.']
      },
      {
        version: '0.12.53',
        date: '2026-11-18',
        title: 'Queue sections during practice',
        bullets: ['Keep all lyrics visible, follow the current measure, and tap a section once to queue it or twice to jump. Songs without a map follow the written score.']
      },
      {
        version: '0.12.52',
        date: '2026-11-18',
        title: 'Sing along from Lyrics',
        bullets: ['Start practice from the lyrics toolbar. Bar highlights and practice lyrics follow the audio output timing. Adjust visual delay in playback settings for your headphones.']
      },
      {
        version: '0.12.51',
        date: '2026-11-18',
        title: 'Song map playback and sing-along practice',
        bullets: ['Open the playback menu to follow the song map. Sing-along practice shows each verse’s lyrics even when the verses share a chart.']
      },
      {
        version: '0.12.50',
        date: '2026-11-17',
        title: 'More reliable app updates',
        bullets: ['Confirm worker activation even when a browser event is missed. Updates still save first and leave other open pages running; stalled updates show recovery steps without clearing browser data.']
      },
      {
        version: '0.12.49',
        date: '2026-11-17',
        title: 'Edit new songs directly on the sheet',
        bullets: ['New and duplicated songs open directly on the sheet. Click the title, chords or notation to edit; the retired full editor no longer opens.']
      },
      {
        version: '0.12.48',
        date: '2026-11-15',
        title: 'Drummer tempo controls',
        bullets: ['Tap the larger buttons for one BPM, or hold to move through multiples of ten. Drag the tempo left or right and tap Reset below it to restore the song tempo.']
      },
      {
        version: '0.12.47',
        date: '2026-11-15',
        title: 'Drummer tempo, accents and tablet controls',
        bullets: [
          'Drummer performance locks manual BPM entry. Tap for one BPM or hold for steps of ten. Beat accents are saved on this device per account and setlist entry.',
          'Performance layouts follow fullscreen and orientation changes. Tablet chart actions show labels, and Listen opens the playback tools without focusing a picker.'
        ]
      },
      {
        version: '0.12.46',
        date: '2026-11-15',
        title: 'Drummer touch controls',
        bullets: ['The drummer BPM readout is touch-safe. Enter a tempo, reset it or change sounds in the toolbar settings. Swipe to turn chart pages and keep the stage and click running when the browser leaves fullscreen.']
      },
      {
        version: '0.12.45',
        date: '2026-11-14',
        title: 'Personal playback preferences',
        bullets: ['Editors can also open playback from the chart toolbar. The reader and editor share playback range, metronome and melody preferences for each account on this device.']
      },
      {
        version: '0.12.44',
        date: '2026-11-14',
        title: 'On-demand playback in read-only charts',
        bullets: ['Read-only charts open with playback controls collapsed. Select Listen to choose a starting bar and beat. Closing the controls stops playback.']
      },
      {
        version: '0.12.43',
        date: '2026-11-14',
        title: 'Sustained chords and read-only playback',
        bullets: [
          'An empty bar holds the preceding chord until the next chord or a written rest, including N.C.',
          'Listeners can select a starting bar and beat in read-only libraries, setlists and shared charts, with optional metronome and melody.',
          'Phone playback and settings have larger tap targets. The chord editor shows the playback target and a visible Done label.'
        ]
      },
      {
        version: '0.12.42',
        date: '2026-11-14',
        title: 'Added-second chords in piano audition',
        bullets: [
          'Chord audition recognizes added-second shorthand such as G2/B, C2 and A2/C# and plays the specified bass. This fixes playback stopping at bar 2 of the intro to “聖靈請祢來充滿我心”.'
        ]
      },
      {
        version: '0.12.41',
        date: '2026-11-14',
        title: 'Melody, pickups and playback to song end',
        bullets: [
          'Choose “From here to song end” to play across sections in the order shown on the score. Toggle the jianpu melody beside the metronome during playback.',
          'Starting at bar 1 with melody enabled includes the pickup in bar 0. Piano attacks line up with the metronome, including the first beat of each bar.'
        ]
      },
      {
        version: '0.12.40',
        date: '2026-11-14',
        title: 'Piano chord audition and metronome',
        bullets: [
          'Hear an unsaved chord, the current bar, or the rest of the section in concert pitch, including slash bass notes.',
          'Timed playback includes an optional metronome. Left and right arrows shift the chord half a beat earlier or later.'
        ]
      },
      {
        version: '0.12.39',
        date: '2026-11-14',
        title: 'Square corners for the selected score',
        bullets: ['The selection frame in the setlist preview follows the square corners of the score page.']
      },
      {
        version: '0.12.38',
        date: '2026-11-13',
        title: 'Member count on shared projects',
        bullets: ['The member count appears when a project has an active invitation or a shared member. Open Share / invite in the project actions to invite the first member.']
      },
      {
        version: '0.12.37',
        date: '2026-11-13',
        title: 'Member count on shared setlists',
        bullets: ['Setlists show the member count once an invitation is active or someone has joined. To invite the first member, choose Share Setlist from the setlist actions.']
      },
      {
        version: '0.12.36',
        date: '2026-11-13',
        title: 'One member management flow for setlists and projects',
        bullets: ['Click Members beside the song count to open the same member list, invitations and role controls used in projects.']
      },
      {
        version: '0.12.35',
        date: '2026-11-13',
        title: 'Member roles for shared setlists',
        bullets: [
          'Open Members and permissions in a shared setlist to give a member viewer or manager access.',
          'Setlist managers can change its performance keys and song order. Project manager access also applies to setlists in that project.'
        ]
      },
      {
        version: '0.12.34',
        date: '2026-11-11',
        title: 'More precise notation entry and song search',
        bullets: [
          'Keep multi-bar selection when clicking jianpu; paste feedback explains count mismatches and unchanged content.',
          'Align eighth- and sixteenth-note selection and insertion positions. Place the opening label before pickup notes and match their spacing to full bars.',
          'Choose shared section labels such as Verse 1/2 independently in the song map.',
          'Rank complete titles and title initials before metadata and lyric fragments.',
          'Chord entry: Tab or Space moves to the next beat, Shift+Tab to the previous beat, and Enter to the next bar.'
        ]
      },
      {
        version: '0.12.33',
        date: '2026-11-08',
        title: 'Clear pastel colors for the song map',
        bullets: [
          'Song map labels share a dark ink on distinct pastel section colors at the selected 115% strength, including in performance mode and print.'
        ]
      },
      {
        version: '0.12.32',
        date: '2026-11-08',
        title: 'Steadier Pencil handwriting',
        bullets: [
          'Small movements of the pen tip are smoothed as you write. Lyrics and charts save the same freehand stroke you see on screen.',
          'The ink layer follows the paper border at every zoom level. Small handwritten loops are less likely to trigger hold-to-shape.'
        ]
      },
      {
        version: '0.12.31',
        date: '2026-11-08',
        title: 'Pinch to size each song and smoother Pencil strokes',
        bullets: [
          'Pinch the lyrics in reading, focus or performance mode. Each song remembers its size on this device.',
          'Freehand strokes filter small zigzags. Hold to tidy an uneven triangle or a five-point star with a small gap.'
        ]
      },
      {
        version: '0.12.30',
        date: '2026-11-08',
        title: 'Apple Pencil in lyrics mode',
        bullets: [
          'Write private notes in the lyrics reader, focused reading and performance mode.',
          'Handwriting scales around its character. Horizontal underlines and highlights follow the words when they wrap.'
        ]
      },
      {
        version: '0.12.29',
        date: '2026-11-07',
        title: 'Faster first visits to prepared charts',
        bullets: [
          'Keep personal note tools inside the performance screen so switching songs avoids a workspace-wide style update.',
          'Prepare the retained chart layers for display before the next tap.'
        ]
      },
      {
        version: '0.12.28',
        date: '2026-11-07',
        title: 'Keep ahead of rapid song turns',
        bullets: [
          'Prepare upcoming charts progressively without restarting a half-second wait on every page turn.',
          'Retain visited charts and expand lookahead within entry and score-size budgets; keep drawing preparation deferred during contact.'
        ]
      },
      {
        version: '0.12.27',
        date: '2026-11-07',
        title: 'Reliable taps after idle and lighter stage updates',
        bullets: [
          'Turn a page on touch release, including the first tap after idle, while suppressing duplicate touch clicks.',
          'Keep toolbar visibility updates away from score styling. Prepare nearby charts one at a time after a quiet input gap.'
        ]
      },
      {
        version: '0.12.26',
        date: '2026-11-07',
        title: 'Independent fullscreen song layouts',
        bullets: [
          'Keep each prepared chart at its own fitted width, columns and scale when changing between single pages and spreads.',
          'Reuse page positions and personal ink without measuring every cached chart on a song turn.'
        ]
      },
      {
        version: '0.12.25',
        date: '2026-11-07',
        title: "Prepared notes, light drummer paper and larger tablet lyrics",
        bullets: [
          "Keep neighboring charts and personal ink initialized during idle time, reusing their canvases when you change songs.",
          "Restore light paper in dark-theme Drummer Mode, and improve tablet lyrics with a 28px touch default and adaptive columns."
        ]
      },
      {
        version: '0.12.21',
        date: '2026-11-07',
        title: "Quicker song changes on stage",
        bullets: [
          "Reuse prepared chart layers and page positions when tapping, swiping or using a pedal to change songs.",
          "Keep stage navigation local, then return the workspace to the current song when you exit."
        ]
      },
      {
        version: '0.12.19',
        date: '2026-11-07',
        title: 'Faster song changes in Performance Mode',
        bullets: [
          'The setlist prepares the previous and next charts during idle time so they are ready when you change songs.',
          'Swipe, tap either half of the screen or use a pedal to turn the page. The side arrows and edge flash have been removed.'
        ]
      },
      {
        version: '0.12.18',
        date: '2026-11-07',
        title: 'Repaired score fonts and quieter page turns',
        bullets: [
          'Restore the original Jianpu font and repair the slur font format for browser loading and PDF embedding.',
          'Use versioned font URLs so installed and offline copies fetch the repaired assets.',
          'Replace floating swipe arrows with a subtle edge light; keep the score still and preserve quick, reversible gestures.'
        ]
      },
      {
        version: '0.12.17',
        date: '2026-11-07',
        title: 'Steadier interaction and adaptive lyrics',
        bullets: [
          'Keep one font size across the setlist; adapt lyric columns to the screen and avoid isolated characters at line ends.',
          'Keep charts steady when opening drawers or turning pages; make mobile tabs and whole setlist cards respond consistently.',
          'Show source singing languages, retain translation references, and keep drummer titles clean while preserving setlist versions.',
          'Respond to TAP immediately and reuse the warmed audio path for quick metronome restarts.',
          'Render library results in batches; improve interrupted menus, keyboard focus, drag feedback and reduced-motion behavior.'
        ]
      },
      {
        version: '0.12.16',
        date: '2026-11-06',
        title: 'Faster navigation and clearer library controls',
        bullets: [
          'Faster library search, setlist changes and Performance Mode navigation, with responsive drawers, menus and touch feedback.',
          'See matching lyric snippets and stable author, version and language details; filter by key, BPM and meter.',
          'Sync favorites and recently used songs across signed-in devices; review and clear selections across searches.',
          'TAP and Play/Stop respond on press, keep held feedback and avoid long-press text selection.',
          'Improve lyric reading and editing controls, and prevent first-use paging hints from overlapping personal notes.'
        ]
      },
      {
        version: '0.12.11',
        date: '2026-11-04',
        title: "Context-aware slash input",
        bullets: [
          "Use the same / key for held beats and slash basses: an empty beat gets /; an existing chord enters bass input.",
          "Keep letter chords, Nashville numbers and bass accidentals working on phone and tablet keyboards."
        ]
      },
      {
        version: '0.12.10',
        date: '2026-11-04',
        title: "Update without closing every tab",
        bullets: [
          "Get an update notice when a new version is ready, with Update now and Later actions.",
          "Save current edits before reloading this tab; keep the page open if saving fails.",
          "Keep other tabs running and avoid interrupting Performance Mode.",
          "Show the current version on the startup screen."
        ]
      },
      {
        version: '0.12.9',
        date: '2026-11-04',
        title: "Compact chart menus and insert-before actions",
        bullets: [
          "Shorter bar context menus keep paste options and ending marks in a second level.",
          "Insert a blank bar before the clicked bar, or insert and name a section before any section label, including the first.",
          "Keep setlist section order and undo behavior when inserting before existing content.",
          "Capitalize the first letter of words in chart annotations and custom navigation text, such as Build and To Chorus."
        ]
      },
      {
        version: '0.12.8',
        date: '2026-11-04',
        title: "Clearer score replacement directions",
        bullets: [
          "Keep library and setlist names visible above long comparisons, with an arrow pointing from the chosen score to the version being replaced.",
          "Name the source and destination explicitly in the fixed confirmation area; give the main action a full row on phones.",
          "Download either reviewed version as a separate song backup, ready to import as a new personal song.",
          "Keep comparison headers and actions in place when Safari scrolls to focused controls, including narrow and landscape layouts."
        ]
      },
      {
        version: '0.12.7',
        date: '2026-11-04',
        title: "Setlist score comparisons and steadier iPad performance",
        bullets: [
          "Add source update notices, visual score comparisons and guarded synchronization to personal setlists, including local offline workspaces.",
          "Choose two or three rows for setlist charts, with two rows by default; preserve temporary meter changes within their sections.",
          "Delete one or several bars from the context menu with Undo, and remove saved unison marks from the notation keyboard.",
          "Reduce performance page-turn rendering and restore the full workspace height when leaving iPad Safari fullscreen. Exit now also leaves Performance Mode.",
          "Allow team administrators to promote existing regular members to administrator while retaining owner and peer-administrator protections."
        ]
      },
      {
        version: '0.12.6',
        date: '2026-11-01',
        title: 'Smoother song changes and phone controls',
        bullets: [
          'Hand off Click on the same native audio route when changing songs, starting the new song at beat one.',
          'Skip hidden chart rendering in phone setlists, phone landscape and portrait Performance mode.',
          'Keep song starts separate from pending settings updates and show the selected tempo immediately.',
          'Separate the phone meter and beats, and keep the full tempo-reset button above playback controls.'
        ]
      },
      {
        version: '0.12.5',
        date: '2026-11-01',
        title: 'Reliable drummer controls and clearer chart changes',
        bullets: [
          'Recover native Click output after app interruptions; preload sounds and balance their volume against Ableton Live Classic.',
          'Keep native BPM input with one decimal place and improve mobile keyboard positioning and touch recovery.',
          'Refresh setlist changes during normal and Performance modes while preserving the active Click timing and chart position.',
          'Add per-song measure-height shortcuts and show meaningful chart changes with aligned miniature measures.',
          'Remove Guitarist mode and show a positive Capo beside the chart Key; hide Capo 0.',
          'Other-app music mixing is excluded; physical iPhone/iPad background and lock-screen verification remains pending.'
        ]
      },
      {
        version: '0.12.4',
        date: '2026-10-31',
        title: 'Toggle Click by tapping a song',
        bullets: [
          'Tap the current song to stop Click; tap it again to play. A pending start can also be cancelled.',
          'Tap another song to switch and play immediately; previous/next controls keep their existing behavior.'
        ]
      },
      {
        version: '0.12.3',
        date: '2026-10-31',
        title: 'Urgent fix: gapless Click measures',
        bullets: [
          'Replace the audible HTML media loop with a native AudioBufferSourceNode loop to remove the pause between beat four and beat one.',
          'Keep beat display on the audio clock and replace tempo/sound buffers at a scheduled audio time.',
          'Keep silent media-session support separate from audible Click timing; mobile background playback still requires device verification.'
        ]
      },
      {
        version: '0.12.2',
        date: '2026-10-31',
        title: 'Click playback and background audio',
        bullets: [
          'Render complete Click measures for media-loop playback, removing the background dependency on page timers.',
          'Keep playback active when leaving the page and resync beats on return; manual stop stays stopped.',
          'Use Ableton Live Classic for new preferences while retaining existing sound choices.',
          'Prepare replacement sounds before switching, show loading progress, retry once, and quietly retain the previous sound on failure.',
          'Handle song selection on touch release with scroll protection; keep the same controls across tablet and wide-screen layouts.',
          'Background and lock-screen behavior in iPhone/iPad Home Screen installations still requires physical-device verification.'
        ]
      },
      {
        version: '0.12.1',
        date: '2026-10-31',
        title: 'Mobile and tablet drummer layout fixes',
        bullets: [
          'Keep the phone Drummer mode entry beside the setlist title, leaving more room to scroll songs.',
          'Align subdivision symbols at their original proportions, including triplets in landscape mode.',
          'Use the phone landscape control order on tablets: beats above tempo, with playback, TAP and song changes together below.',
          'Enlarge tablet song-change buttons and reserve space for tempo reset so it does not overlap playback.'
        ]
      },
      {
        version: '0.12.0',
        date: '2026-10-31',
        title: "Drummer mode and performance controls",
        bullets: [
          "Open Drummer mode from a setlist and tap a song to start its click, with per-song subdivision and accent controls.",
          "Adjust BPM with TAP, +/- and reset; choose MultiTracks, Drive or Ableton Live Classic click sounds.",
          "Use a compact phone landscape console, or Performance mode with a complete A4 chart on larger landscape screens.",
          "Customize MIDI and keyboard mappings for TAP, playback, tempo, song changes and chart pages; MIDI also supports relative encoders.",
          "Supported browsers request media playback for Click in silent mode; leaving the page still stops playback.",
          "Move Guitarist mode into the menu and improve mode transitions, fullscreen exit and immediate button feedback."
        ]
      },
      {
        version: '0.11.20',
        date: '2026-10-31',
        title: 'Copy personal songs to teams',
        bullets: [
          'Copy one song from its action menu or select multiple songs in Manage songs and copy them together.',
          'Choose a team where you can edit songs, review the selection, and keep your personal originals.',
          'Create separate copies for matching team songs without overwriting existing arrangements; copy up to 500 songs at a time.',
          'Use the shared dialog transitions, mobile layout and keyboard controls; stop stale or unsynced transfers.'
        ]
      },
      {
        version: '0.11.19',
        date: '2026-10-31',
        title: 'Smoother keyboards, mobile navigation and dialogs',
        bullets: [
          'Coordinate keyboard opening, collapsing and chart avoidance; respect manual scrolling during transitions.',
          'Add moving selection highlights and brief content transitions to input modes and mobile song, setlist and settings tabs.',
          'Smooth invitation, sharing and member dialogs, their internal views, and notification, tempo and action menus.',
          'Release modal focus and scroll locks correctly on close; keep keyboard actions immediate and respect reduced motion.'
        ]
      },
      {
        version: '0.11.18',
        date: '2026-10-30',
        title: 'Unified keyboards and clearer music notation',
        bullets: [
          'Unify chord, rhythm and jianpu keys, color pickers and touch key previews; keep desktop colors visible when keys are collapsed.',
          'Fit phone landscape keys without scrolling, move advanced rhythm values into the keyboard, and keep feedback outside its layout.',
          'Prevent repeated chord modifiers and preserve slash-bass accidentals; fix rhythm backspace at the end of a passage.',
          'Give dense four-chord measures more breathing room while preserving measure widths, beat anchors and type height.',
          'Refine rhythm beams, crossheads, accents, ties and tuplet brackets, including visible numeral alignment and shared-beam grouping.'
        ]
      },
      {
        version: '0.11.17',
        date: '2026-10-30',
        title: 'Clearer spacing for four-chord measures',
        bullets: [
          'Keep a visible gap between four full-beat chord changes without changing their spelling or attacks.',
          'Avoid applying a second strong compression while balancing a measure that already needed fitting.'
        ]
      },
      {
        version: '0.11.16',
        date: '2026-10-30',
        title: 'Rhythm beams and iPad section dragging',
        bullets: [
          'Align Bach rhythm beams to the visible stems at every preview zoom level.',
          'Hold the sheet still while dragging a section; scroll slowly only at the preview edge.',
          'Remove repeated song titles from continuation pages.',
          'Keep original song names when copying team songs to the personal library.'
        ]
      },
      {
        version: '0.11.15',
        date: '2026-10-30',
        title: 'Saved chart context and reliable mobile layouts',
        bullets: [
          'Show the last successful chart edit and name changed songs and fields before switching workspaces.',
          'Keep phone song search usable above the keyboard and remove the phone editor-mode toggle.',
          'Separate adjacent slash chords and keep full-beat chord sizes consistent within each measure.',
          'Recalculate app and performance bounds after leaving iPad fullscreen.'
        ]
      },
      {
        version: '0.11.14',
        date: '2026-10-30',
        title: 'Readable performance charts in dark mode',
        bullets: [
          'Keep performance charts, lyrics and lyric books on light paper with their original ink colors while the interface remains dark.',
          'Retain the fullscreen focus fix and cover rapid focus recovery before the entry request completes.'
        ]
      },
      {
        version: '0.11.13',
        date: '2026-10-30',
        title: 'Stable iPad fullscreen and chord keyboard',
        bullets: [
          'Keep page-turner focus on a non-editable surface during native fullscreen, including entry and foreground recovery.',
          'Remember the selected letter or number chord keyboard after closing, Performance Mode and reload.',
          'Delete on an empty chord beat moves to the previous beat without deleting the measure.'
        ]
      },
      {
        version: '0.11.12',
        date: '2026-10-29',
        title: "Balanced chord spacing and beat labels",
        bullets: [
          "Balance visual spacing between chords of different widths with bounded beat-position adjustments and modest condensation, preserving space beside barlines and repeat signs.",
          "Keep subdivisions separated from the following full-beat chord, center labels such as 3 and 3& above their chords, and balance whitespace around continuation slashes.",
          "Exclude anticipation arrows from chord-width measurements while retaining accidental overhangs; preserve rhythm notes, melody and stored beat positions."
        ]
      },
      {
        version: '0.11.11',
        date: '2026-10-29',
        title: "Stable chord beat positions",
        bullets: [
          "Place chords on a full-measure beat grid so eighth, quarter, dotted and sustained notes no longer shift harmony horizontally.",
          "Use consistent chord positions and baselines with melody, rhythm or harmony alone, including incomplete, sparse and deleted notation.",
          "Preserve subdivisions, collision fitting and chord compression, empty-beat selection, editing carets and anticipation markers."
        ]
      },
      {
        version: '0.11.10',
        date: '2026-10-29',
        title: "Preview editing, keyboard controls and notation alignment",
        bullets: [
          "Drag and resize the desktop notation keyboard, remember its placement and scale, and dock the keyboard on phones and tablets while keeping the edited measure visible.",
          "Copy complete measures once, then choose measures, chords, rhythm or jianpu when pasting; support Command/Ctrl selection, Shift ranges and the paste shortcut.",
          "Recognize consecutive chords without case sensitivity, align chords to rhythm or melody as notes are entered, and preserve readable spacing and consistent slash baselines.",
          "Cycle normal, leading double, trailing double and final barlines with matching keyboard indicators; keep selection outlines and note pointers clear of musical barlines.",
          "Fix dark-mode notation contrast, triplet-rest conversion and slash-chord spelling while preserving explicitly written flat scale degrees."
        ]
      },
      {
        version: '0.11.9',
        date: '2026-10-29',
        title: "Independent connection status and print-only continuation labels",
        bullets: [
          "Check server reachability at startup, when returning to the App, and periodically without switching songs; separate connection status from cached scores and pending saves.",
          "Show continuation labels only in PDFs and printed pages, keeping the live score view clear."
        ]
      },
      {
        version: '0.11.8',
        date: '2026-10-29',
        title: "Even chord spacing and independent measure fitting",
        bullets: [
          "Balance four-on-the-beat chord spacing using facing glyph outlines, including raised extensions and accidentals.",
          "Keep the original chord height and notation; fit each measure independently so a long chord cannot condense neighboring measures.",
          "Preserve subdivision timing, score layout, and PDF fitting."
        ]
      },
      {
        version: '0.11.7',
        date: '2026-10-29',
        title: 'Remove legacy songs from setlists',
        bullets: [
          'Fix removal failures caused by defaults added when loading older scores, including the only song in a setlist.',
          'Preserve the empty setlist, source song, undo and redo, and protection against concurrent score edits.'
        ]
      },
      {
        version: '0.11.6',
        date: '2026-10-28',
        title: "Invitation journeys, lyric search and clearer editing",
        bullets: [
          "Redesign setlist and project invitations, with a continuous Google sign-in return and App arrival transition triggered only by explicit invitation actions.",
          "Share or invite directly from project and setlist lists, and dismiss the workspace switcher when interacting elsewhere.",
          "Search saved Chinese and English lyrics from the song library and Add songs, preserving title, pinyin and Zhuyin matching.",
          "Start new song libraries empty and hide built-in symbol test pages while preserving user-created songs.",
          "Keep desktop song information in an anchored panel up to 480px wide, with tabs and a scrollable body on short screens.",
          "Improve dark-mode contrast throughout library/setlist score comparisons, update directions and confirmation buttons."
        ]
      },

      {
        version: '0.11.5',
        date: '2026-10-28',
        title: 'Restore or explicitly adopt a setlist tempo',
        bullets: [
          'Restore a setlist song to its existing library BPM directly from the tempo control.',
          'When the library has no tempo, authorized song editors can explicitly choose Set as original tempo. Practice adjustments and Performance Mode never adopt a tempo automatically.',
          'Save only the chosen BPM to the current source song, preserving other score content and existing setlist arrangements. Concurrent source edits stop the write instead of being overwritten.',
          'Keep global Undo available for adopting an original tempo, and retain the setlist tempo if the library write fails.'
        ]
      },

      {
        version: '0.11.4',
        date: '2026-10-28',
        title: 'Offline startup and compact connection status',
        bullets: [
          'Open previously loaded songs, setlists and projects from a cache scoped to the current account and workspace, without waiting for a slow connection or flashing the personal workspace.',
          'Show Offline Mode or Online as a small dot and label inside the existing toolbar, without an extra banner or header height.',
          'Reconnect and refresh in the background while preserving the selected song. Keep cached scores viewable and resume editing after checking the session and current server version.',
          'Keep Performance Mode stable during background updates, and retain the installed page and asset versions together for reliable offline opening.'
        ]
      },

      {
        version: '0.11.3',
        date: '2026-10-28',
        title: 'Score modification times and sidebar update status',
        bullets: [
          'Show library and setlist score modification dates side by side in version comparisons, including seconds and the device time zone.',
          'Identify library updates, setlist edits, conflicting edits and versions awaiting comparison directly beside each song in the setlist sidebar.',
          'Record each setlist score edit on the server. Renames, ordering and performance settings preserve its date; older scores without a reliable record show that the time is unknown.'
        ]
      },

      {
        version: '0.11.2',
        date: '2026-10-28',
        title: 'Clear Undo/Redo feedback and steady sharing status',
        bullets: [
          'Show Undo/Redo progress, completion and errors at the top center on phone, tablet and desktop. Update one notification in place, including chart drafts.',
          'Keep the current setlist sharing status and expanded participant panel through Undo/Redo. Ordinary content changes no longer clear and reload sharing information.',
          'Retain the previous sharing information during explicit refreshes, and load the correct status when changing workspaces or setlists.'
        ]
      },

      {
        version: '0.11.1',
        date: '2026-10-28',
        title: 'More precise search and reliable iPhone navigation',
        bullets: [
          'Exclude editorial review markers from pronunciation search and prioritize exact song names, so dr and ㄉㄖ find 點燃 first.',
          'Fix About and Help taps in the mobile navigation menu.',
          'Keep a named loading screen while restoring the last workspace and setlist location. Retry a failed load without flashing personal content.',
          'Reserve three-finger Undo/Redo before Safari starts list scrolling, include final release movement and allow gestures on the list after using a text or sort field.'
        ]
      },
      {
        version: '0.11.0',
        date: '2026-10-28',
        title: 'Global Undo and a calmer workspace',
        bullets: [
          'Undo and redo song order, song removal, setlist and project deletion, archive and content edits. Keep the last 50 actions on this device, separately for each account and library.',
          'Restore deleted projects with their original setlist grouping and memberships. Recovery checks current permissions and preserves unrelated collaborative edits.',
          'Use three fingers left to undo and right to redo on iPhone/iPad, or the existing buttons and keyboard shortcuts. Ordinary text fields retain native text undo.',
          'Pin projects, use compact search that folds away when empty, and keep dragging songs continuously with edge scrolling. Remove duplicate shared setlist entries from the root.',
          'Source-song deletion archives it first. Explicit permanent deletion remains irreversible and clears the workspace history.'
        ]
      },

      {
        version: '0.10.0',
        date: '2026-10-27',
        title: "Project folders, smarter search and faster chart editing",
        bullets: [
          "Browse project folders, setlists and songs in a clear hierarchy. Unassigned setlists stay beside projects; member and permission management is focused and compact.",
          "Drag songs directly to reorder. Adjust Key and BPM in each song row, with Key, personal Capo and numeric tempo controls in the toolbar. Type a decimal BPM or use ±1; setlist tempo stays in that copy.",
          "Search with pinyin, initials, Zhuyin and standard Zhuyin keyboard input typed in English mode. Literal matches remain first, and the pronunciation dictionary loads on demand.",
          "See explicit library-to-setlist and setlist-to-library update directions with side-by-side differences. Reverting an author edit no longer creates a false change; sync notices no longer move the score.",
          "Close an empty cell into a horizontal line without moving later measures. Right-click to clear, close or reopen, with undo; normalize Em7-5 to Em7b5.",
          "Fix utility-keyboard overlap and dark Key contrast. Improve tablet swipe gestures, visible-song focus and interruption of automatic scrolling."
        ]
      },
      {
        version: '0.9.27',
        date: '2026-10-27',
        title: "Remember projects and smoother setlist navigation",
        bullets: ["Reopen the same project, meeting and song on this account and browser. Archived or unavailable meetings return to their parent project; archived or unavailable projects return to All Setlists.", "Enter meetings with a directional slide and reverse the path when returning. Show named loading feedback over the score preview before rendering the next meeting.", "Meeting, project and member swipe actions update only the dragged row, with opaque foregrounds and hidden action layers. Preserve vertical scrolling, long-press selection, role controls and removal confirmations."]
      },
      {
        version: '0.9.26',
        date: '2026-10-27',
        title: 'Keep chords and barlines steady during startup',
        bullets: ['Chart rows update their geometry immediately instead of animating position and size after viewport or font measurements. This fixes chords and barlines sliding inside stationary paper while loading.', 'Section selection and highlight colors keep their existing feedback.']
      },
      {
        version: '0.9.25',
        date: '2026-10-27',
        title: 'Stable chart startup and restored pinch zoom',
        bullets: ['Measure the viewport and chart before the first visible frame so opening or refreshing starts at the correct fitted scale and centered position.', 'Restore pinch zoom after returning from About or Help in both song and setlist views; reattach measurement observers and release the old pane listeners.']
      },
      {
        version: '0.9.24',
        date: '2026-10-27',
        title: 'Batch bar editing and direct barline switching',
        bullets: ['Delete selected bars with Delete or Backspace and undo the whole batch in one step.', 'Whole-bar paste overwrites from the destination while preserving the key and meter of untouched bars. Insert before and after remain available in the context menu.', 'The barline button cycles through double, final and off on phone, tablet and desktop; repeat signs keep their own picker.']
      },
      {
        version: '0.9.23',
        date: '2026-10-27',
        title: 'Personal setlist views and a tighter app header',
        bullets: ['Nashville, fixed-do and movable-do setlist views are personal to this account/browser, including preview, performance mode and PDF export. Owners and viewers can choose independently.', 'Remove the empty status row above the team-setlist toolbar while preserving system safe areas and update notices.']
      },
      {
        version: '0.9.22',
        date: '2026-10-27',
        title: 'Raised chord extensions and preserved degree spelling',
        bullets: ['Chord extension numbers sit at the upper right while quality words stay at the lower right; slash basses follow the actual suffix width.', 'Flat six and sharp five remain distinct through numeric input, transposition and slash-bass display.', 'Save an edited team-setlist score as a separately named library song while preserving the source and setlist link.']
      },
      {
        version: '0.9.21',
        date: '2026-10-27',
        title: 'Fit two-line charts by their actual height',
        bullets: ['Full pages tighten the gaps between rows while keeping bar heights and voice lanes intact. Preview, setlists and PDF export use the same page breaks.']
      },
      {
        version: '0.9.20',
        date: '2026-10-27',
        title: 'Restore two-line bar height',
        bullets: ['Chord-only bars respect the default or selected two-line height. Extra intro voices still add height only to their own row.']
      },
      {
        version: '0.9.19',
        date: '2026-10-26',
        title: 'Mobile panels, anchored zoom and quiet interactions',
        bullets: [
          'Pinch zoom keeps the point between your fingers anchored and reduces repeated layout work during the gesture.',
          'Song details slides from the bottom and supports pulling down to close; the app frame stays fixed while internal panes scroll.',
          'Mobile setlists and projects use clearer rows, aligned Key/Capo controls and deliberate removal menus, including dark mode.',
          'Chord-only rows stay compact while melody and additional voices reserve their own height.',
          'Menus, disclosures and notifications have short, interruptible transitions. Keyboard input and song selection stay immediate; reduced motion updates live.'
        ]
      },
      {
        version: '0.9.18',
        date: '2026-10-26',
        title: 'Mobile editing, continuous voices and stable setlist pages',
        bullets: [
          'Mobile song info has clear tabs and its own scroll area; the sign-in button is easier to find.',
          'Edit all voices with the same notation keyboard, rename the current bar’s voice, and open Text from the same header position in every notation mode.',
          'Notation keyboards fit their content and short screens. Pickup markers and automatic light/dark changes match the rest of the interface.',
          'Rhythm and melody stay close to their chords. Saved setlist arrangements are used consistently so page counts stay stable when switching songs.'
        ]
      },
      {
        version: '0.9.17',
        date: '2026-10-26',
        title: 'Google account selection at sign-in',
        bullets: [
          'Google sign-in now asks which account to use each time, so signing out of a secondary account lets you choose your main account again.'
        ]
      },
      {
        version: '0.9.16',
        date: '2026-10-26',
        title: 'Safe source tracking across multiple setlists',
        bullets: [
          'Each setlist copy tracks its own source baseline: distinguish setlist edits, a newer library source, conflicts, and unknown legacy versions.',
          'Unchanged old copies can refresh from the library but cannot overwrite its newer score. Conflicts require explicitly choosing which version to keep.',
          'Both update directions preserve performance Key, personal Capo and valid section order, save full backups, and leave other setlists unchanged.'
        ]
      },
      {
        version: '0.9.15',
        date: '2026-10-26',
        title: 'Reliable on-stage page turning, preview pickups and live libraries',
        bullets: [
          'Performance mode holds background score updates and reconnect sync until you exit, preserving the current song and page while offline.',
          'iPad home-screen mode renews page-turner focus through idle and foreground return. Long pedal holds and touch swipes no longer produce a second turn on release.',
          'App updates wait until open pages close so an on-stage session keeps its offline assets.',
          'Edit pickup lengths directly in preview. Team song updates and editing indicators preserve active preview drafts and cursor positions.'
        ]
      },
      {
        version: '0.9.14',
        date: '2026-10-26',
        title: 'Important: manual sync from setlist to song library',
        bullets: [
          'Setlist edits stay in the setlist. A Sync to song library button appears for owners and administrators only when the score differs; Key and Capo changes do not trigger it.',
          'Original scores are backed up. If either version changes during confirmation, refresh the preview before syncing. Performance keys, Capo and setlist section order stay separate.',
          'Name sorting recognizes Chinese numbers: meetings one, two, nine, ten and eleven now appear in numeric order.'
        ]
      },
      {
        version: '0.9.13',
        date: '2026-10-26',
        title: '團隊總管理員與更清楚的共用歌單',
        bullets: [
          '擁有者可授予總管理員，管理全部曲庫、歌單、專案與一般成員權限。',
          '成員角色可直接用下拉選單修改，支援搜尋、篩選與實際管理範圍；每個人也能查看自己的管轄範圍。',
          '歌單管理員負責選曲、歌序與共用 Key；和弦、歌詞與段落受到保護，Capo 保持個人設定。',
          '共用歌單更頻繁更新；新增歌單後自動調整專案篩選，角色變更時保留未儲存草稿。'
        ]
      },
      {
        version: '0.9.11',
        date: '2026-10-26',
        title: 'Team administrators and clearer shared setlists',
        bullets: [
          'Owners can appoint team administrators to manage all charts, setlists, projects, and general members.',
          'Change roles directly from each member’s dropdown, with search, filters, and their actual project and setlist scope. New invitations default to View Only.',
          'Setlist managers choose songs, arrange their order, and set shared keys. Chart content stays protected, and Capo stays personal.',
          'Shared setlists refresh more frequently, project filters follow newly created setlists, and permission changes preserve unsaved drafts.'
        ]
      },
      {
        version: '0.9.11',
        date: '2026-10-23',
        title: 'Fullscreen performance, mixed bilingual lyrics, and richer notation',
        bullets: [
          'Performance Mode requests browser fullscreen and fits two A4 pages on wide screens, with spread navigation and single pages on phones and portrait tablets.',
          'Mixed Chinese/English lyrics alternate Chinese above English, with complete sentence pairs kept together in reading views, setlists, performance, and PDF exports.',
          'Charts support jianpu voices, grouped grace notes, accents and phrase arcs, half-note triplets, chord pass variants, and source chords with unspecified timing or key.',
          'Includes the latest setlist navigation, workspace recovery, batched NAS queries, and transient fetch retries.'
        ]
      },
      {
        version: '0.9.10',
        date: '2026-10-14',
        title: 'More room for mobile setlists and reliable local backups',
        bullets: [
          'Phone navigation and setlist controls use compact rows, with sorting, archived setlists, and project management available on demand.',
          'Personal workspace backups use IndexedDB to support large libraries and repeated setlist key changes, with verified writes and previous-snapshot recovery.',
          'Existing localStorage backups remain readable, and responsive sidebars reset their position when switching from phone to desktop layouts.'
        ]
      },
      {
        version: '0.9.9',
        date: '2026-09-07',
        title: 'Safer sync, draft recovery, and file-only PDF sharing',
        bullets: [
          'PDF export on phones and tablets shares only the PDF file, without extra title, text, or URL items.',
          'Offline sync tracks explicit deletions and keeps newer or previously unseen remote records. Pending changes are isolated by account and library.',
          'Team edits have local drafts with recovery, conflict confirmation, and backup downloads. Failed views offer retry and data recovery.',
          'Team invitations are available in the app inbox and notification bell, with accept and decline actions.',
          'Editors, shared pages, and PDF tools load on demand, with offline caching and automated release checks.'
        ]
      },
      {
        version: '0.9.7',
        date: '2026-08-21',
        title: 'Preview bar multi-select and consolidated 0.9.6 notes',
        bullets: [
          'Added Command/Ctrl-click multi-selection on preview bars, with a right-click batch menu for selected bars.',
          'Selected bars can now be copied and pasted as a group; empty targets are filled directly while non-empty targets offer paste-before and paste-after placement.',
          'Option+1 through Option+9 now batch-toggle repeat ending numbers across selected bars while preserving the existing single-bar shortcut when nothing is selected.',
          'Consolidated the 0.9.6 release notes for bar row height controls, team library role hardening, personal imports, archive/delete flows, realtime safety checks, and Bach rhythm geometry fixes into the latest in-app changelog.'
        ]
      },
      {
        version: '0.9.5',
        date: '2026-07-27',
        title: 'Shared setlist section sync fix',
        bullets: [
          'Shared setlists and shared projects now prefer the per-setlist song copy when loading song data, so section additions and deletions made inside a setlist are visible to people it is shared with.'
        ]
      },
      {
        version: '0.9.4',
        date: '2026-07-27',
        title: 'Rhythm lane click fix',
        bullets: [
          'Fixed clicks on existing rhythm lanes so the rhythm notation passes the click event back to the preview editor and reliably opens the rhythm keyboard.'
        ]
      },
      {
        version: '0.9.3',
        date: '2026-07-27',
        title: 'Rhythm keyboard reopen fix',
        bullets: [
          'Fixed the preview editor reopening path so tapping back into rhythm after Done targets the rhythm lane instead of reusing the lower-lane fallback anchor.'
        ]
      },
      {
        version: '0.9.2',
        date: '2026-07-27',
        title: 'Preview notation editing polish',
        bullets: [
          'Added preview keyboard copy and paste for chord bars, jianpu riffs, and rhythm patterns, with clearer color separation between copy and paste actions.',
          'Updated chord hardware shortcuts: Space moves to the next beat, Enter moves to the next bar, Shift+Space inserts a beat before the current beat, and Shift+Enter inserts a bar before the current bar.',
          'Fixed jianpu dotted-note and cross-beat capacity checks so patterns such as eighth-quarter-eighth can fill two beats exactly.',
          'Improved jianpu slur targeting, section-title manual line breaks, title casing, and zoomed preview text clarity.'
        ]
      },
      {
        version: '0.9.1',
        date: '2026-07-19',
        title: 'iPad-first setlists and smoother touch editing',
        bullets: [
          'Unified setlist overview, detail, add-songs, and project-management navigation with remembered filters for owned and shared content.',
          'Kept the chart position stable while zooming and compacted phone song information without letting the bottom keyboard cover the last bar.',
          'Repaired duplicated legacy bar IDs and preserved additional accidentals so entries such as E#b and Eb#5 remain intact.',
          'Made split-and-name actions visible on continuation rows and fixed touch section reordering so long-press dragging no longer pans the page.'
        ]
      },
      {
        version: '0.9.0',
        date: '2026-07-18',
        title: 'Preview-first editing and importable song sharing',
        bullets: [
          'Edit chords, song information, and section structure directly from the chart preview with adaptive desktop, iPhone, and iPad controls.',
          'Section actions now support rename, duplicate-after, and protected deletion while preserving unique IDs, transposition meaning, Setlist order, and Undo history.',
          'Select and share multiple songs with one link, preview every chart or lyric sheet, and import the whole bundle into a personal library.',
          'Import conflicts are tracked by source song rather than title and can be resolved by creating a copy or overwriting the existing imported song.'
        ]
      },
      {
        version: '0.8.30',
        date: '2026-06-04',
        title: 'Personal capo save status and key/capo behavior',
        bullets: [
          'Signed-in users now get clearer save feedback when a personal capo override is stored per setlist.',
          'Refined how changing key interacts with an existing capo so the played key stays on a guitar-friendly shape.'
        ]
      },
      {
        version: '0.8.29',
        date: '2026-06-04',
        title: 'Shared-project managers (Phase 1)',
        bullets: [
          'Project owners can now promote joined members to "manager" from the project sharing panel.',
          'Managers may edit the project\'s shared key and reorder its setlist songs; everyone else stays read-only.'
        ]
      },
      {
        version: '0.8.28',
        date: '2026-06-04',
        title: 'Fix preview going blank on token refresh',
        bullets: [
          'Fixed the setlist/project preview going blank after a Supabase token refresh or tab refocus, which previously reloaded the workspace and cleared the current selection mid-session.'
        ]
      },
      {
        version: '0.8.27',
        date: '2026-06-03',
        title: 'Dark-mode contrast and phone setlist drawer scroll',
        bullets: [
          'Fixed dark-mode text that was invisible — the ChordMaster wordmark, overflow menu items, and project/setlist titles sitting on the dark sidebar.',
          'The phone setlist drawer now scrolls the project header, sharing panel, search, and sort together with the list, giving the list more room.'
        ]
      },
      {
        version: '0.8.26',
        date: '2026-06-03',
        title: 'Always-on auto-save and iPad safe-area fixes',
        bullets: [
          'Auto-save is now always on; the on/off toggle has been removed.',
          'Sharing panels use a compact refresh icon button instead of a full row.',
          'Respects iOS safe-area insets so the top bar no longer sits under the iPad status bar, and fixes the setlist selection frame size in iPad landscape.'
        ]
      },
      {
        version: '0.8.25',
        date: '2026-06-03',
        title: 'Setlist navigation, page badge, performance mode, and sync status',
        bullets: [
          'Setlist preview gains a back-to-top button, and clicking any song\'s section/chord switches the focused song and jumps the editor.',
          'Multi-page sheets show a clear "page x / n" badge on every page.',
          'Performance Mode chrome auto-hides after 2s and reappears on touch; project panels are collapsible; the sidebar shows an always-visible sync-status icon.'
        ]
      },
      {
        version: '0.8.24',
        date: '2026-06-03',
        title: 'Preview add-bar interaction and chord-box shortcuts',
        bullets: [
          'Clicking the "+" slot after the last bar appends a bar (repeatable) in both song-library and setlist modes, with new bars focused for immediate typing.',
          'In the chord box, Backspace on an empty bar deletes it, and `[`, `]`, `\\` toggle repeat-start / repeat-end / final-bar markers.'
        ]
      },
      {
        version: '0.8.23',
        date: '2026-06-02',
        title: 'Setlist layout, sidebar scroll, and continuous preview',
        bullets: [
          'Compacted the setlist panel header (new-setlist "+" next to search, share button on the project-name row).',
          'Fixed sidebar song/setlist lists getting clipped, and restored the continuous full-setlist preview.',
          'Editor core row is now Title / Key / Tempo / Time / Shuffle (Capo moved to Advanced); chords are forced to a sans-serif font.'
        ]
      },
      {
        version: '0.8.22',
        date: '2026-06-02',
        title: 'Compact sidebars and rhythm layout polish',
        bullets: [
          'Compacted the sidebars and polished the rhythm-lane layout.'
        ]
      },
      {
        version: '0.8.21',
        date: '2026-06-01',
        title: 'Keep the section "+" add button visible',
        bullets: [
          'The section "+" add button now stays pinned and visible even when there are enough sections to overflow the row.',
          'The inline "+" is now available in song-library editing too, not just setlists.'
        ]
      },
      {
        version: '0.8.20',
        date: '2026-06-01',
        title: 'Native PDF export, per-account capo, and share-to-contacts',
        bullets: [
          'iPad now exports PDF via the Filesystem + Share sheet, since WKWebView ignores direct jsPDF downloads.',
          'Signed-in users remember capo per-account on every setlist, and can share directly to previously-shared contacts with an in-app bell notification.',
          'Unsaved edits are flushed on tab/app exit so a cloud-first reload merges them instead of dropping them, plus Nashville suffix alignment and crowded-chord spacing fixes.'
        ]
      },
      {
        version: '0.8.10',
        date: '2026-05-30',
        title: 'Projects layer, sharing, and joined-project refinements (0.8.10–0.8.19)',
        bullets: [
          'Added a Project layer above setlists (CRUD, archive with iOS-style swipe, two-level navigation) with per-project share links and a "Join Project" flow.',
          'Joined projects can be drilled into for read-only setlist viewing, wired through the initial workspace load, with capo-edit and back-to-projects fixes.',
          'Parallelised cloud sync, preserved slash-chord bass spelling, and fixed several preview focus/flicker issues when switching songs.'
        ]
      },
      {
        version: '0.8.8',
        date: '2026-05-28',
        title: 'iPadOS setlist polish',
        bullets: [
          'iPadOS setlist polish, including Performance Mode page-turner key fixes and better iPad Safari page-turner focus capture.'
        ]
      },
      {
        version: '0.8.7',
        date: '2026-05-26',
        title: 'Compound-meter jianpu fix, multi-measure rest, and chord layout polish',
        bullets: [
          'Fixed 6/8 and other compound-meter jianpu where notes beyond the first pulse overflowed past the bar line.',
          'Added a multi-measure rest symbol — type `|N|` (e.g. `|4|`) in a chord cell to render an N-bar rest.',
          'Single-chord bars and bars with chords on beats 1 and 3 are no longer auto-compressed; the chord renders at natural size anchored to its beat.',
          'Bar toolbar 1234 / ♬ icons are now text labels `簡譜` / `節奏`, reordered so they sit next to each other.'
        ]
      },
      {
        version: '0.8.6',
        date: '2026-05-25',
        title: 'Desktop setlist workflow and performance paging',
        bullets: [
          'Desktop setlist mode now uses List, Detail, and Add Songs panels so larger setlist libraries are easier to manage.',
          'Clicking a song inside a setlist now scrolls the right-side preview directly to that song.',
          'Performance Mode now turns pages by tapping the left or right half of the screen.'
        ]
      },
      {
        version: '0.8.5',
        date: '2026-05-19',
        title: 'Full setlist preview scrolling',
        bullets: [
          'Added full setlist preview scrolling so the entire setlist can be reviewed in the main preview area.'
        ]
      },
      {
        version: '0.8.4',
        date: '2026-05-07',
        title: 'Team invite and mobile rhythm fixes',
        bullets: [
          'Team Invite failures now show the underlying Supabase reason instead of a generic message.',
          'Duplicate personal libraries are deduped in the workspace switcher, with a migration to merge existing duplicates and prevent new ones.',
          'Fixed compact triplet markers being clipped in narrow mobile rhythm lanes.'
        ]
      },
      {
        version: '0.8.3',
        date: '2026-05-06',
        title: 'Key spelling and section focus fixes',
        bullets: [
          'Fixed `Bb` being displayed as `A#` in the chart preview and key-sync flows.',
          'Constrained transposed song keys to the official KeyPicker spelling set.',
          'New sections now focus the section title field first instead of jumping directly to the first chord input.'
        ]
      },
      {
        version: '0.8.2',
        date: '2026-05-06',
        title: 'Rehearsal input bug fixes',
        bullets: [
          'Improved TAP tempo so BPM feedback appears inside the TAP button without forcing full metadata re-renders while tapping.',
          'Added reusable suggestions for Version and Translator from existing songs, and fixed spacebar entry in those fields.',
          'Fixed Segno and Coda markers overlapping bar numbers by letting navigation markers take priority.'
        ]
      },
      {
        version: '0.8.1',
        date: '2026-05-05',
        title: 'Search normalization update',
        bullets: [
          'Improved Song Library, Setlist, and add-song search normalization.',
          'Search now treats `你` and `祢` as equivalent for worship-song wording differences.',
          'Search now normalizes Simplified and Traditional Chinese with OpenCC so either script can match the other.'
        ]
      },
      {
        version: '0.8.0',
        date: '2026-05-05',
        title: 'Song-level YouTube reference player',
        bullets: [
          'Added song-level band and vocal references with YouTube URL, reference key, BPM, normalization, import/export, sync, and share-payload support.',
          'Added a bottom mini player for song view, setlist preview, and Performance Mode with band/vocal switching, play/pause, seek controls, and YouTube fallback links.',
          'Added BPM-based practice speed controls, TAP tempo, effective BPM display, reference key vs chart key comparison, and clearer Transpose extension guidance.',
          'Improved reference metadata layout and responsive behavior so URL, key, BPM, and TAP controls remain usable on narrower screens.'
        ]
      },
      {
        version: '0.7.0',
        date: '2026-04-23',
        title: 'Cloud sync, shared setlists, performance mode, and PDF export update',
        bullets: [
          'Added Supabase sign-in and sync foundations, public read-only song/setlist sharing, share-link functions, and joined shared setlist loading.',
          'Added shared setlist membership management, personal Key/Capo/display overrides, fuller shared setlist song details, and improved share/import auth flows.',
          'Added Performance Mode entry points, mobile performance controls, PDF export cancellation, and a faster single-canvas PDF export path for large or mobile setlists.',
          'Improved responsive editor/sidebar layouts, picker overlays, lyrics pagination, sheet bar-number placement, and several performance-mode stability issues.'
        ]
      },
      {
        version: '0.6.0',
        date: '2026-04-09',
        title: 'Service Setlist, unified key/capo controls, and compact editor update',
        bullets: [
          'Added Service Setlist with per-entry song overrides, setlist-level display settings, and full-set PDF/export flow.',
          'Unified Key and Capo selection across the app with shared popup pickers and a tighter metadata toolbar in both song and setlist modes.',
          'Improved setlist preview synchronization, sidebar add-song flow, and several layout/measurement bugs in the editor and sheet preview.'
        ]
      },
      {
        version: '0.5.0',
        date: '2026-04-04',
        title: 'Section key change, pickup workflow, and editor/preview sync update',
        bullets: [
          'Added section-level key changes that cascade to later sections, plus preview-side Key markers and automatic chord rewriting in the editor.',
          'Added an editor-only pickup bar workflow with preview pickup rendering before the first bar.',
          'Improved accidental spacing, section drag/drop key inheritance, and several editor/preview synchronization details.'
        ]
      },
      {
        version: '0.3.0',
        date: '2026-04-03',
        title: 'Jianpu workflow, labels, and bar-number update',
        bullets: [
          'Added jianpu copy/paste, accidentals, shared bar labels, section split-from-middle, and bar-number display modes.',
          'Improved jianpu spacing, duration switching, chord/rhythm alignment, and shortcut behavior.',
          'Updated README and workflow notes so the documentation matched the editor flow at that stage.'
        ]
      },
      {
        version: '0.1.0',
        date: '2026-04-01',
        title: 'Version badge, About page, and Help page',
        bullets: [
          'Added a visible version badge and wired the frontend directly to the project version.',
          'Added About and Help pages to centralize product framing, usage notes, and backup reminders.',
          'Future feature work only needs a matching version bump to stay reflected in the UI.'
        ]
      }
    ]
  },
  zh: {
    aboutSections: [
      {
        title: '產品定位',
        description: '把和弦譜、級數譜、相對簡譜、固定調簡譜與段落編排放在同一個工作流裡。',
        bullets: [
          '適合敬拜團、流行歌曲排練、教學講義與臨時轉調整理。',
          '編輯器和譜面預覽同步，方便一邊輸入一邊檢查版面、導覽記號與段落色彩。',
          '支援一般和弦、Nashville 級數譜、固定調 `1=C` 簡譜，以及段落轉調。'
        ]
      },
      {
        title: '資料與備份',
        description: '歌庫預設保存在目前瀏覽器裡，適合快速使用，但仍建議定期備份。',
        bullets: [
          '可匯出 Song Library JSON 作為備份或跨裝置移轉。',
          '可直接匯出 PDF 給團隊排練或現場使用，並搭配右側預覽縮放與段落 Key 標示檢查版面。',
          '較早版本的歌譜在載入或匯入時會先做整理，降低舊資料打不開的機率。'
        ]
      }
    ],
    helpSections: [
      {
        title: '快速開始',
        description: '先建立歌曲，再用左側歌庫管理與右側譜面預覽確認結果。',
        bullets: [
          '點「新歌」建立歌曲，再直接點譜面的標題、和弦或簡譜編輯。',
          '在上方工具列可切換 Key、Capo、123 級數譜、固定調簡譜與 PDF 匯出。',
          '左側 Song Library 可搜尋、複製、刪除、匯入與匯出整個歌庫。'
        ]
      },
      {
        title: '快速輸入',
        description: '常用的輸入流程已經針對排練用法做過加速。',
        bullets: [
          '新增小節時預設為空白，點譜面的和弦或記譜區即可開始輸入。',
          '和弦輸入時，Tab 或 Space 到下一拍，Enter 到下一小節。',
          '段落預設已補齊常見的 Count-In、Verse、Chorus、Turnaround、Breakdown、Bridge、Interlude 等名稱。',
          '段落可設定自己的轉調，後面段落也會自動承接新的 key。'
        ]
      },
      {
        title: '試聽與練唱',
        description: '同一首歌可以一邊播放和弦，一邊切換譜面與歌詞。',
        bullets: [
          '點譜面上的「播放」從頭播，先點小節空白處可從該處播放。歌曲有曲序時，可到播放設定選擇按曲序播放。',
          '播放中切到歌詞，和弦會接著播。要結束播放，可在譜面或歌詞頁按「停止」。',
          '在歌詞頁點「練唱」，關閉歌詞後可在譜面接著看當前小節和拍位。點段落一次會在當前段落結束後跳轉，再點同一段就立即跳轉。'
        ]
      },
      {
        title: '參考音源練習',
        description: '每首歌可保存樂團版本與歌手版本 YouTube 參考音源。',
        bullets: [
          '樂團版本與歌手版本可各自保存 YouTube URL、reference 原調與 BPM。',
          '歌曲模式、歌單預覽與 Performance Mode 都可開啟 mini player，不必離開譜面。',
          '可使用播放 / 暫停、前後跳秒、BPM 式速度控制、半音差顯示與 TAP tempo 輔助練習。'
        ]
      },
      {
        title: '預覽與輸出',
        description: '可直接在譜面編輯，並在匯出或列印前確認排版。',
        bullets: [
          '可用縮放與拖曳檢查譜面細節，點和弦或簡譜即可編輯。',
          '`Export JSON` 建議作為定期備份。',
          '`Export PDF` 會直接把目前預覽輸出成 PDF。'
        ]
      }
    ],
    changelogEntries: [
      {
        version: APP_VERSION,
        date: '2026-12-05',
        title: '減少雲端更新提示',
        bullets: ['背景讀取雲端內容連續失敗三次才顯示一次短暫通知。系統會保留目前內容並繼續重試。']
      },
      {
        version: '26.12.13',
        date: '2026-12-05',
        title: '開發管理員的名單可見性',
        bullets: ['團隊擁有者可選擇在其他成員的團隊與分享名單中隱藏開發管理員。']
      },
      {
        version: '26.12.12',
        date: '2026-12-05',
        title: '任命開發測試人員為總管理員',
        bullets: ['團隊擁有者可從「特殊存取紀錄」將開發測試人員任命為總管理員。']
      },
      {
        version: '26.12.11',
        date: '2026-12-05',
        title: '各小節依聲部名稱安排欄寬',
        bullets: ['簡譜和節奏只有顯示聲部名稱的小節才會留名稱欄。']
      },
      {
        version: '26.12.10',
        date: '2026-12-05',
        title: '收起空白聲部欄',
        bullets: ['整排沒有聲部名稱時，自動收起名稱欄，讓簡譜和節奏使用小節寬度。']
      },
      {
        version: '26.12.9',
        date: '2026-12-05',
        title: '聲部名稱與節奏對齊',
        bullets: [
          '多聲部的第一個小節顯示「主聲部」。可在記譜鍵盤清空名稱並儲存。',
          '同一拍的節奏音符會對齊上方的和弦與休止符。'
        ]
      },
      {
        version: '26.12.8',
        date: '2026-12-05',
        title: '點選小節直接播放',
        bullets: [
          '點「播放」從頭播，或先點小節的空白處選起點。有編輯權時，點和弦會停止播放並開啟編輯。',
          '開發測試人員可以查看唯讀成員名單。擁有者可另外允許檢視專案與歌單的分工及待接受邀請。'
        ]
      },
      {
        version: '26.12.7',
        date: '2026-12-05',
        title: '團隊權限儀表板與擁有者設定',
        bullets: [
          '總管理員可在權限儀表板搜尋專案和歌單，查看並調整成員職務。',
          '擁有者可更改團隊名稱、將所有權轉給總管理員，或查看刪除範圍並輸入團隊全名確認刪除。'
        ]
      },
      {
        version: '26.12.6',
        date: '2026-12-05',
        title: '專案、歌單與歌曲庫可分別任免管理員',
        bullets: [
          '專案頁左上角會顯示專案名稱，返回按鈕會標出目的地。',
          '總管理員可在團隊成員名單調整歌曲庫權限，或到專案和歌單的「成員與權限」任免管理員。',
          '升任專案管理員後會接管整個專案的歌單。解除時收回繼承權限，其他專案和歌曲庫的任命各自保留。',
          '歌單管理員可以從曲庫選歌、移除歌曲、排序，並為每次出現的歌曲設定 Key、版本與備註。'
        ]
      },
      {
        version: '26.12.5',
        date: '2026-12-04',
        title: '總管理員可直接管理共享歌單',
        bullets: [
          '團隊總管理員與擁有者從分享連結或個人區開啟團隊歌單與專案，會直接使用團隊管理權限。',
          '在專案的「成員與權限」可任命專案管理員，讓對方負責這個專案的歌單。'
        ]
      },
      {
        version: '26.12.4',
        date: '2026-12-04',
        title: '分辨歌單與專案管理員',
        bullets: [
          '成員名單、角色選單和權限通知會寫明「歌單管理員」或「專案管理員」。同時持有團隊和分享權限的人，可查看這兩種身分各自適用的地方。'
        ]
      },
      {
        version: '26.12.3',
        date: '2026-12-04',
        title: '查看專案與歌單的成員權限',
        bullets: [
          '從歌單名單可看出誰直接加入、誰透過專案加入，以及每個人的角色。',
          '從專案名單可看出每個人能看哪些歌單、在哪些歌單是管理員。同一個人只列一次。',
          '團隊擁有者和總管理員會出現在團隊每個專案與歌單的名單，並標明權限涵蓋全團隊。'
        ]
      },
      {
        version: '26.12.2',
        date: '2026-12-04',
        title: '團隊歌單草稿自動重試',
        bullets: [
          '暫時存不上去時，會保留本機草稿並自動重試。若雲端歌單也有修改，會留下草稿供比對。',
          '打開「本機同步紀錄」可查看失敗時間、原因，以及伺服器回傳的錯誤碼。'
        ]
      },
      {
        version: '26.12.1',
        date: '2026-12-04',
        title: '團隊歌單儲存狀態',
        bullets: [
          '修改已載入的歌單會直接送出儲存。伺服器忙碌、尚未開始寫入時，會重新核對歌單再試一次。',
          '本機草稿和雲端同步分開顯示。雲端儲存失敗時，會提示原因或下一步。',
          '網頁版以年份、月份和當月版次命名。每個月從第 1 版開始。'
        ]
      },
      {
        version: '0.12.104',
        date: '2026-12-04',
        title: '更新時保留團隊草稿',
        bullets: [
          '按「立即更新」時，先將未儲存的團隊修改留在本機再重新載入。重開後可恢復草稿，按「儲存修改」上傳。',
          '本機草稿寫入失敗時，會保留原分頁和畫面上的修改。'
        ]
      },
      {
        version: '0.12.103',
        date: '2026-12-04',
        title: '精簡編譜快捷鍵提示',
        bullets: [
          '滑鼠停在功能鍵上或以鍵盤選到功能鍵時，會顯示最簡單的快捷鍵，包含節奏重音和關閉工具。',
          '休止符選單可按 / 插入拍點斜線。搶拍與拖拍會顯示按法，並提示何時需要先選取和弦。'
        ]
      },
      {
        version: '0.12.102',
        date: '2026-12-04',
        title: '分享個人歌曲庫裡的歌曲',
        bullets: [
          '從歌曲旁的選單分享單首，或從曲庫選單勾選最多 100 首，共用一條連結。',
          '收到連結後可預覽樂譜，登入即可匯入個人歌曲庫。曾匯入的歌曲可逐首選擇另存或覆蓋。'
        ]
      },
      {
        version: '0.12.101',
        date: '2026-12-03',
        title: '編譜快捷鍵與節奏選取',
        bullets: [
          '將滑鼠停在功能鍵上或用鍵盤選到功能鍵，就會顯示快捷鍵。和弦休止、節奏與簡譜共用時值鍵。',
          '往左跨回上一小節會選取最後一個音符或休止符。改變時值後會維持選取。',
          '補滿延拍斜線會從選中的空拍開始，並跳過已有內容的拍位。',
          '調整 BPM 後才會顯示「儲存速度」。譜面重新整理時，相同播放內容可繼續試聽。'
        ]
      },
      {
        version: '0.12.100',
        date: '2026-12-03',
        title: '和弦試聽跟著譜面節奏',
        bullets: ['鋼琴依主節奏列在指定拍位起音和休止，也能在小節線前彈出標記為提前的和弦。']
      },
      {
        version: '0.12.99',
        date: '2026-12-03',
        title: '鼓手模式可儲存歌曲速度',
        bullets: ['用 TAP 或加減鍵調好速度後，點「儲存速度」即可把 BPM 寫到當前歌曲的歌單譜面。']
      },
      {
        version: '0.12.98',
        date: '2026-12-03',
        title: '收起空白弱起格',
        bullets: ['空白弱起在譜面預覽只顯示「編輯弱起」。點開後才顯示輸入區。']
      },
      {
        version: '0.12.97',
        date: '2026-12-03',
        title: '弱起簡譜與多人署名',
        bullets: ['弱起簡譜的底線依正式小節的拍號分組。版本與多人翻譯署名中的同一個名字只顯示一次。']
      },
      {
        version: '0.12.96',
        date: '2026-12-03',
        title: '同名歌曲署名只顯示一次',
        bullets: ['版本和翻譯的署名相同時，曲庫、歌單摘要及歌詞頁只顯示一次。']
      },
      {
        version: '0.12.95',
        date: '2026-12-03',
        title: '同一行排五個小節',
        bullets: ['在第五小節的「小節操作」選擇「併入上一行」，第四、第五小節就會排在原本第四格的左右兩半。可隨時取消合併排版。']
      },
      {
        version: '0.12.94',
        date: '2026-12-03',
        title: '修正和弦降記號輸入',
        bullets: ['可逐字輸入 6b、F#m7b5 等和弦，降記號會正確接在目前編輯的和弦。']
      },
      {
        version: '0.12.93',
        date: '2026-12-03',
        title: '和弦依選定拍位輸入',
        bullets: ['輸入下一個和弦前先選拍位。按 & 或開啟「拍內和弦」即可選擇後半拍。']
      },
      {
        version: '0.12.92',
        date: '2026-12-03',
        title: '節拍器拍點色條加厚',
        bullets: ['兩條拍點色條略為加厚，並恢復原本的間距。']
      },
      {
        version: '0.12.91',
        date: '2026-12-03',
        title: '鼓手模式的節拍器控制',
        bullets: [
          '節拍器提示移到控制區上方。音訊出錯時仍可點播放重試、用 TAP 測速或切歌。',
          '每拍可在重音、靜音和一般之間循環。原先設為輕拍的拍點會改用一般檔。'
        ]
      },
      {
        version: '0.12.90',
        date: '2026-12-03',
        title: '連接你使用的 AI',
        bullets: [
          '依 Claude、ChatGPT、Codex、Gemini、Perplexity 或其他遠端 MCP 工具的步驟連線，測試歌單查詢並確認可提交哪些變更。'
        ]
      },
      {
        version: '0.12.89',
        date: '2026-12-03',
        title: 'AI 搜尋專案與歌單',
        bullets: [
          '列出專案時，AI 也能取得各專案的場次歌單、未歸入專案的歌單，以及使用中歌單的數量。',
          '「我的 AI 連線與草稿」新增歌單編排教學，包含演出 Key、BPM、歌序與確認儲存步驟。'
        ]
      },
      {
        version: '0.12.88',
        date: '2026-12-03',
        title: '專案總覽與掃譜目的地',
        bullets: [
          'AI 的專案總覽按個人或團隊歌曲庫列出專案、場次歌單及未歸入專案的歌單。',
          '從紙本照片或 PDF 轉成譜面草稿時，可以指定團隊歌曲庫。省略目的地時使用自己的個人歌曲庫，確認後儲存。'
        ]
      },
      {
        version: '0.12.87',
        date: '2026-12-03',
        title: '我的 AI 提示詞與連線步驟',
        bullets: [
          '「我的 AI」可切換 ChatGPT 網頁版或 Codex 的連線步驟，並依選定的個人或團隊歌曲庫顯示提問範例。',
          '個人區擁有者可提交轉譜、專案與歌單提案。管理多個團隊時，變更既有歌單或專案要指定團隊，確認頁會顯示目的地。',
          '首次登入時若兩個視窗同時開啟個人區，會使用同一個曲庫。'
        ]
      },
      {
        version: '0.12.86',
        date: '2026-12-02',
        title: 'AI 專案、歌單與轉譜',
        bullets: [
          '網站完成 AI 連線設定後，登入可從帳號選單開啟「我的 AI 連線與草稿」，取得 MCP 網址並管理連線。',
          '團隊擁有者與總管理員可在自己管理的團隊請 AI 提議建立或管理專案與歌單、調整歌序，以及設定單首歌的演出 BPM 和 Key。在 ChordMaster 核對並確認後儲存。',
          'AI 可將能讀取的照片、PDF、錄音或 YouTube 片段整理成可編輯的歌譜。開放草稿提交的帳號可在校對後把歌曲存入自己的歌曲庫或自己管理的團隊歌曲庫。',
          '恢復連線時若歌單已有新的 AI 編排，會保留離線草稿供核對。'
        ]
      },
      {
        version: '0.12.85',
        date: '2026-12-02',
        title: '轉調標示與單行譜分頁',
        bullets: [
          '譜頭正確顯示 Cm 轉 Eb，整首移調或使用 Capo 時也會保留各段調名。',
          '單行譜依小節高度與行距分頁，讓最後一行和空白譜線都留在頁尾上方。'
        ]
      },
      {
        version: '0.12.84',
        date: '2026-12-02',
        title: '手機輸入與弱起連接線',
        bullets: [
          '手機上的試聽設定與轉調選單在輸入鍵盤內開啟，保留上方譜面。',
          '簡譜從弱起連到第一小節時，兩段弧線各畫到小節交界。中文輸入法選字時，段落名稱會等選字完成才更新。'
        ]
      },
      {
        version: '0.12.83',
        date: '2026-12-02',
        title: '新歌命名',
        bullets: [
          '新增歌曲時依序使用「新歌」、「新歌 2」等最小可用名稱。既有歌曲數量和舊長編號都不影響新歌的名稱。'
        ]
      },
      {
        version: '0.12.82',
        date: '2026-12-02',
        title: '簡譜聲部游標',
        bullets: [
          '簡譜的三角形會跟著正在編輯的聲部，選到空拍、休止符或延音線也能看清位置。點弱起小節的副聲部音符，可以直接編輯該聲部。'
        ]
      },
      {
        version: '0.12.81',
        date: '2026-12-02',
        title: '節奏輸入游標',
        bullets: [
          '節奏輸入的三角形對準選取的音符頭或休止符，選到空位時則標示插入位置。弱起拍和多聲部也會在編輯中的聲部顯示游標。'
        ]
      },
      {
        version: '0.12.80',
        date: '2026-12-02',
        title: '和弦、簡譜與節奏鍵盤',
        bullets: [
          '和弦、簡譜與節奏鍵盤共用編輯操作列。手機可一邊看譜，一邊輸入、切換位置、複製貼上或刪除。',
          '「拍內和弦」、「字母和弦」與「數字和弦」直接標示用途。「整小節」保持單行，點鍵輸入的 sus 等和弦記號可以一次刪除。',
          '節奏與簡譜都能用「上一音」、「下一音」移動。按 T 可切換節奏延音線或簡譜圓滑線。簡譜的樂句線可選兩端，固定調與首調的切換鍵也會直接顯示目的模式。'
        ]
      },
      {
        version: '0.12.79',
        date: '2026-12-01',
        title: '提前 ¼ 拍箭頭',
        bullets: [
          '在演奏記號選擇「提前 ¼ 拍」。D 寫在第 2 拍，整小節試聽會在 1a 換成 D。'
        ]
      },
      {
        version: '0.12.78',
        date: '2026-11-29',
        title: '離線草稿與重連權限',
        bullets: [
          '離線時的團隊歌單與譜面修改保留在本機。重連後要按「儲存修改」，並通過最新的團隊角色和歌單指派檢查，才會上傳。',
          '重連後不會補送斷線前尚未送出的共享歌單操作。'
        ]
      },
      {
        version: '0.12.77',
        date: '2026-11-29',
        title: '共享歌單編輯權限更新',
        bullets: [
          '共享歌單的歌曲設定開著時也會檢查權限。降為檢視者後關閉編輯器，已移除且無其他授權時回到歌單列表。',
          '降權或移除與儲存同時發生時，由資料庫依交易順序決定。權限先撤回，歌曲資訊、BPM、Key、曲序及排序變更就不會寫入。',
          '無編輯權的共享歌單排序無法再復原或重做。若儲存因權限變動被拒，會重新載入最新權限。'
        ]
      },
      {
        version: '0.12.76',
        date: '2026-11-29',
        title: '退出共享歌單與專案',
        bullets: [
          '同時有歌單和專案授權時，可分開退出。只要還有一種授權，就會留在同一首歌。',
          '正在看的共享歌單失去所有授權時，回到歌單列表。',
          '停止分享會撤回對應的邀請及成員授權。個人 Capo 設定會保留。'
        ]
      },
      {
        version: '0.12.75',
        date: '2026-11-28',
        title: '共享歌單排序與個人設定',
        bullets: [
          '共享歌單管理員可從歌曲列的選單將歌曲上移或下移，也可復原排序。',
          '共享歌單的小節編號設定依登入帳號記住。重新開啟歌單時會一起載入個人的 Capo 設定。',
          '只可為目前有權查看的歌單歌曲儲存個人 Capo。'
        ]
      },
      {
        version: '0.12.74',
        date: '2026-11-28',
        title: '共享歌單與專案權限',
        bullets: [
          '共享歌單管理員可從歌曲列或工具列調整本場 BPM。儲存失敗時保留輸入，可直接重試。',
          '共享專案的查看成員、調整角色與移除成員使用相同權限。已歸檔的共享歌單標示為僅供檢視。'
        ]
      },
      {
        version: '0.12.73',
        date: '2026-11-28',
        title: '歌譜試聽調性與速度',
        bullets: [
          '在歌譜的試聽設定升降半音、調整 BPM。',
          '同一首歌的試聽與練唱共用臨時設定。停止或播完後會恢復歌曲設定。'
        ]
      },
      {
        version: '0.12.72',
        date: '2026-11-28',
        title: '曲序常用段落',
        bullets: [
          '曲序編輯器新增「常用段落」，可直接把 Intro、High Praise 等演奏提示插入指定位置。'
        ]
      },
      {
        version: '0.12.71',
        date: '2026-11-28',
        title: '共享歌單歌曲設定與譜面署名',
        bullets: [
          '譜面的相同詞曲與翻譯署名只顯示一次。',
          '共享歌單管理員可在右上角「歌曲設定」編輯本場曲序與歌曲資訊。'
        ]
      },
      {
        version: '0.12.70',
        date: '2026-11-28',
        title: '拍位顯示與標註刪除',
        bullets: [
          '可判斷拍位的小節直接顯示和弦，只有仍需人工核對的拍位會顯示提示。',
          '在待確認標註上按右鍵，或在觸控螢幕上長按，即可選擇「刪除標註」。刪除後可按「撤銷」復原。'
        ]
      },
      {
        version: '0.12.69',
        date: '2026-11-27',
        title: '歌譜輸入與人工覆核',
        bullets: [
          '在歌名旁勾選「待人工」即可完成人工覆核。將待確認標註拖出譜面即可移除，其他演奏提示會保留。',
          '和弦可用 Option／Alt 加方向鍵跨小節移拍。節奏可用數字輸入、用加減鍵調整時值，簡譜可選擇輸入時試聽。',
          '文字頁可直接加入常用樂團提示。選取多個小節後按 ⌘D 或 Ctrl+D 可重複整組，並可一步復原。'
        ]
      },
      {
        version: '0.12.68',
        date: '2026-11-27',
        title: '跨小節拖曳和弦時保留剪貼簿內容',
        bullets: ['修正 Safari 跨小節拖曳和弦時誤觸「已複製 1 小節的完整小節」的問題。拖曳會保留剪貼簿內容，放手後仍可按 ⌘C 複製小節。']
      },
      {
        version: '0.12.67',
        date: '2026-11-27',
        title: '和弦拖曳改拍與跨小節移動',
        bullets: ['在譜面抓住 3& 的和弦，往左拖回第 3 拍，或往右拖到第 4 拍。也能跨小節移動。落點已有和弦時，兩顆和弦都保留原位。拖進垃圾桶刪除後可按撤銷。']
      },
      {
        version: '0.12.66',
        date: '2026-11-26',
        title: '拖曳和弦換拍與同型小節核對',
        bullets: ['在譜面左右拖曳和弦即可換拍。遇到拍位待核的小節，可採用建議拍位，一次確認本曲內調性、拍號與和弦順序相同的待核小節。']
      },
      {
        version: '0.12.65',
        date: '2026-11-26',
        title: '歌單多選移除與介面細節',
        bullets: [
          '打開歌單後點「多選移除」，逐首勾選再確認移出。歌曲仍保留在歌曲庫，可整批撤銷。',
          '確認和重新命名改用 App 內視窗，團隊成員的確認窗會出現在目前視窗上方。',
          '調整選單、通知與部分視窗的動態回饋，並改善深色模式、快捷鍵搜尋、曲序編輯和手機表單。'
        ]
      },
      {
        version: '0.12.64',
        date: '2026-11-26',
        title: '拍內和弦輸入',
        bullets: ['和弦輸入平常只顯示正拍。按 & 即可在同一拍加入第二個和弦，觸控可點 &+。需要 e 或 a 時，再展開拍位選單。']
      },
      {
        version: '0.12.63',
        date: '2026-11-22',
        title: '簡化手機與平板的 PDF 匯出',
        bullets: ['手機和平板匯出歌譜或歌單後，只需點「開啟或下載 PDF」，即可用系統的檔案選單分享給 LINE 或其他 App。']
      },
      {
        version: '0.12.62',
        date: '2026-11-22',
        title: '從手機和平板傳送 PDF 附件',
        bullets: ['在 iPhone 或 iPad 主畫面版匯出後，點「開啟或下載 PDF」，再點檔名下方的「更多⋯」選擇接收 App。在 Safari 可下載 PDF，再從「檔案」分享給 LINE 或其他 App。']
      },
      {
        version: '0.12.61',
        date: '2026-11-22',
        title: '在 iPad 分享匯出的 PDF',
        bullets: ['在 iPad Safari 或從主畫面開啟 ChordMaster 時，匯出歌譜或歌單後可點「分享 PDF」傳送檔案。若清單中找不到 LINE，可開啟 PDF 預覽，再從分享選單的「選項」選擇 PDF。']
      },
      {
        version: '0.12.60',
        date: '2026-11-20',
        title: '空間不足時也能切換團隊',
        bullets: ['裝置儲存空間不足時仍可切換團隊。NAS 暫時無法讀取時，可唯讀開啟已有副本的曲庫，恢復連線後會重新確認權限並載入最新譜面。']
      },
      {
        version: '0.12.59',
        date: '2026-11-20',
        title: '等候連線時也能更新 App',
        bullets: ['登入或曲庫載入期間可以安裝已下載的網頁版更新。遇到暫時連線錯誤，App 會重試開啟曲庫及同步已排隊的個人修改。']
      },
      {
        version: '0.12.58',
        date: '2026-11-19',
        title: 'NAS 忙碌時保留登入狀態',
        bullets: ['已登入的手機遇到 NAS 忙碌或連線逾時時，會保留帳號並自動重試。從主畫面重新開啟時，可以先查看已快取的曲庫。']
      },
      {
        version: '0.12.57',
        date: '2026-11-19',
        title: '練唱時調整調性與速度',
        bullets: ['在「練唱設定」可逐半音升降調或調整 BPM。停止練唱後恢復歌曲或歌單設定。']
      },
      {
        version: '0.12.56',
        date: '2026-11-18',
        title: '練唱接續看譜',
        bullets: ['歌詞練唱可切回譜面跟拍並保留預選段落。快捷鍵可跨分類搜尋，使用說明可按主題查閱，關於頁可展開歷史版本。']
      },
      {
        version: '0.12.55',
        date: '2026-11-18',
        title: '專注閱讀時接續練唱',
        bullets: ['練唱工具列可直接預選段落，進出專注閱讀時接續播放。切換同一首歌的譜面與歌詞可繼續播放和弦。加入的共享歌單摘要省略原調和 Capo。']
      },
      {
        version: '0.12.54',
        date: '2026-11-18',
        title: '在原來的歌詞頁練唱',
        bullets: ['沿用閱讀字型、欄位與分頁。未排曲序時依譜面 D.S.、Coda 記號行進，有曲序時可為未對應的步驟指定譜段。']
      },
      {
        version: '0.12.53',
        date: '2026-11-18',
        title: '練唱時預選下一段',
        bullets: ['完整保留歌詞並標出段落與小節。點一次預選下一段，再點一次立即跳。未設定曲序時依譜面順序播放。']
      },
      {
        version: '0.12.52',
        date: '2026-11-18',
        title: '從歌詞開始練唱',
        bullets: ['在歌詞工具列點「練唱」即可開始。小節與唱詞跟隨音訊輸出時間，使用耳機時可在播放設定微調畫面延遲。']
      },
      {
        version: '0.12.51',
        date: '2026-11-18',
        title: '曲序播放與練唱模式',
        bullets: ['在試聽設定選擇練唱模式，歌詞會跟著曲序切換。兩段主歌共用同一段譜時，仍顯示各自的歌詞。']
      },
      {
        version: '0.12.50',
        date: '2026-11-17',
        title: '版本更新切換修正',
        bullets: ['更新會同時確認新版啟用狀態，避免漏掉瀏覽器通知就持續等待。更新前仍先儲存內容；無法切換時會提示復原步驟，不必清除瀏覽器資料。']
      },
      {
        version: '0.12.49',
        date: '2026-11-17',
        title: '新歌直接在譜面編輯',
        bullets: ['新增與複製歌曲直接顯示譜面，點標題、和弦或簡譜即可編輯，不再開啟舊的整頁編輯器。']
      },
      {
        version: '0.12.48',
        date: '2026-11-15',
        title: '鼓手速度控制',
        bullets: ['鼓手模式的加減鍵已加大。從 77 BPM 長按加號會依序到 80、90，長按減號則到 70、60。左右拖動速度數字可連續調速，點數字下方的「原速」即可回到歌曲原本的 BPM。']
      },
      {
        version: '0.12.47',
        date: '2026-11-15',
        title: '鼓手速度、重音與平板看譜工具',
        bullets: [
          '鼓手演出模式鎖住 BPM 數字輸入。點加減鍵微調 1 BPM，長按每次增減 10 BPM。每首歌的逐拍重音依帳號與歌單記在這台裝置。',
          '演出畫面在全螢幕與橫直向切換時跟隨視窗尺寸。平板看譜工具列顯示手寫、歌詞和演出模式文字，點試聽只展開工具。'
        ]
      },
      {
        version: '0.12.46',
        date: '2026-11-15',
        title: '鼓手演出防誤觸',
        bullets: ['鼓手模式的速度數字改為唯讀，手動 BPM、還原速度與音色集中到上方的節拍器設定。橫滑可在演出樂譜翻頁，瀏覽器退出全螢幕時會保留演出版面與節拍。']
      },
      {
        version: '0.12.45',
        date: '2026-11-14',
        title: '記住個人試聽設定',
        bullets: ['編輯者也能從看譜工具列開啟試聽。播放範圍、節拍器與簡譜旋律的選擇會依帳號記在這台裝置，並在看譜和打譜時共用。']
      },
      {
        version: '0.12.44',
        date: '2026-11-14',
        title: '唯讀試聽按需展開',
        bullets: ['唯讀譜面預設收起播放控制。點「試聽」可選小節與拍位，收起時會停止播放。']
      },
      {
        version: '0.12.43',
        date: '2026-11-14',
        title: '空白小節延音與唯讀試聽',
        bullets: [
          '空白小節會延續上一個和弦，遇到下一個和弦、休止或 N.C. 才換音或收音。',
          '唯讀曲庫、歌單與歌曲分享頁可選起始小節及拍位，搭配節拍器與簡譜旋律試聽。',
          '手機上的試聽與設定按鈕加大，和弦編輯器會顯示試聽對象及「完成」文字。'
        ]
      },
      {
        version: '0.12.42',
        date: '2026-11-14',
        title: '加二音和弦試聽',
        bullets: [
          '和弦試聽支援 G2/B、C2 與 A2/C# 等加二音簡寫，依譜彈出斜線低音。修正《聖靈請祢來充滿我心》在前奏第 2 小節中斷的問題。'
        ]
      },
      {
        version: '0.12.41',
        date: '2026-11-14',
        title: '曲尾連播、簡譜旋律與弱起試聽',
        bullets: [
          '選「從這裡到曲尾」可依譜面順序跨段播放。在節拍器旁勾選「旋律（簡譜）」，就能一起核對和弦與主旋律。',
          '從第一小節開頭啟播時，勾選旋律會先彈第 0 小節的弱起。鋼琴現在依取樣的實際起音對拍，並縮短換和弦前的淡出。'
        ]
      },
      {
        version: '0.12.40',
        date: '2026-11-14',
        title: '鋼琴和弦試聽與節拍器',
        bullets: [
          '點選譜上的和弦就能試聽未儲存的修改，或從播放鍵旁選擇整個小節、從目前拍位播到段尾。鋼琴依實際調性發聲，也能聽出斜線低音。',
          '連播預設開啟節拍器，每小節第一拍有重音，可在播放中切換。左箭頭提前半拍，右箭頭延後半拍。'
        ]
      },
      {
        version: '0.12.39',
        date: '2026-11-14',
        title: '歌單譜頁外框改為直角',
        bullets: ['歌單中選取的譜頁改用直角外框，四角與白色譜頁對齊。']
      },
      {
        version: '0.12.38',
        date: '2026-11-13',
        title: '專案開放邀請後顯示成員人數',
        bullets: ['專案沒有有效邀請且尚無共享成員時，會隱藏「成員 0 人」。需要邀請第一位成員時，可從「專案操作 → 分享／邀請」開啟。']
      },
      {
        version: '0.12.37',
        date: '2026-11-13',
        title: '歌單開放邀請後顯示成員人數',
        bullets: ['未開啟邀請且尚無共享成員時，歌單會隱藏「成員 0 人」。可從「歌單操作 → 分享歌單」開啟邀請。']
      },
      {
        version: '0.12.36',
        date: '2026-11-13',
        title: '歌單與專案使用相同的成員管理入口',
        bullets: ['點歌曲數旁的「成員」與人數，進入和專案相同的成員管理頁，可邀請、調整權限或移除成員。']
      },
      {
        version: '0.12.35',
        date: '2026-11-13',
        title: '共享歌單的成員權限',
        bullets: [
          '開啟共享歌單的「成員與權限」，即可將成員設為唯讀或管理員。',
          '歌單管理員可調整該歌單的共用 Key 和歌序。專案管理員的權限也適用於專案內的歌單。'
        ]
      },
      {
        version: '0.12.34',
        date: '2026-11-11',
        title: '簡譜選取、弱起排版與逐拍輸入',
        bullets: [
          '多選小節時點到簡譜不再中斷選取；貼上數量不符或內容相同時顯示明確提示。',
          '對齊八分與十六分音符的選取及輸入位置；段首標記移到弱起前方，弱起與後續小節的音符間距一致。',
          '曲序編輯可分別安排 Verse 1/2 等共用段落的各個選項。',
          '完整歌名與完整縮寫優先於其他資訊及歌詞片段，例如 dr 優先列出「點燃」。',
          '和弦輸入：Tab 或 Space 下一拍、Shift+Tab 上一拍、Enter 下一小節。'
        ]
      },
      {
        version: '0.12.33',
        date: '2026-11-08',
        title: '譜面曲序套用「淡彩深字・清透版」',
        bullets: [
          '譜面、演出及列印的曲序色塊套用第二款配色，使用 115% 色彩濃度和統一深墨色文字。'
        ]
      },
      {
        version: '0.12.32',
        date: '2026-11-08',
        title: '改善 Pencil 寫字時的抖動',
        bullets: [
          '在歌詞和樂譜上慢慢寫字時，即時穩定線尾，抬筆後也會保留寫下的筆畫。',
          '修正放大樂譜時筆跡與落筆處的偏移，也減少書寫小迴圈時誤觸停筆修形。'
        ]
      },
      {
        version: '0.12.31',
        date: '2026-11-08',
        title: '雙指調整每首歌的字級與手寫筆跡改善',
        bullets: [
          '歌詞閱讀、專注閱讀和全螢幕演出都可雙指縮放，每首歌在此裝置各自記住字級。',
          '改善手寫直線的小鋸齒，並放寬細長三角形、不規則五角星與收筆缺口的停筆修形判定。'
        ]
      },
      {
        version: '0.12.30',
        date: '2026-11-08',
        title: '歌詞模式支援 Apple Pencil',
        bullets: [
          '在歌詞閱讀、專注閱讀和全螢幕演出中加入個人手寫筆記。',
          '旋轉平板或調整字級時，筆跡跟著落筆處的字縮放。跨字的水平底線與螢光標記會隨歌詞折行。'
        ]
      },
      {
        version: '0.12.29',
        date: '2026-11-07',
        title: '改善第一次翻到下一首歌的延遲',
        bullets: [
          '演出模式的個人筆記工具留在全螢幕內，切換歌曲時可避免整個工作區重新計算樣式。',
          '預載時也預先繪製譜面，讓連續往後翻歌更快顯示。'
        ]
      },
      {
        version: '0.12.28',
        date: '2026-11-07',
        title: '改善連續快速換歌的預載進度',
        bullets: [
          '逐首往後準備歌曲，移除每次翻頁重新等待半秒的限制，減少快翻時按下才建立新譜面的情況。',
          '保留看過的譜面，依曲目數與譜面大小限制預載量；手寫接觸期間繼續暫停背景準備。'
        ]
      },
      {
        version: '0.12.27',
        date: '2026-11-07',
        title: '修正閒置後輕點與演出換歌停頓',
        bullets: [
          '輕點在觸控結束時直接翻頁，處理閒置後第一下點按，並防止同次觸控重複翻頁。',
          '工具列顯示與隱藏只更新控制項；空檔逐首預備前後歌曲，避開連續翻頁與書寫。'
        ]
      },
      {
        version: '0.12.26',
        date: '2026-11-07',
        title: '全螢幕換歌保留各首譜面尺寸',
        bullets: [
          '單頁與雙頁歌曲各自預排，換歌不再連帶重排前後相鄰的譜面。',
          '沿用頁面位置與個人筆跡，減少切換當下的量測與版面更新。'
        ]
      },
      {
        version: '0.12.25',
        date: '2026-11-07',
        title: "相鄰譜與筆記預載、平板閱讀與夜間譜紙修正",
        bullets: [
          "閒置時先準備相鄰歌曲的譜與個人筆記，換歌時沿用畫布與筆跡定位。",
          "修正鼓手模式夜間譜紙背景，平板歌詞預設 28px 並改善分欄與可用空間。"
        ]
      },
      {
        version: '0.12.21',
        date: '2026-11-07',
        title: "減少全螢幕換歌延遲",
        bullets: [
          "換歌時直接使用已排好的譜面圖層與頁面位置，減少重新排版和樣式計算。",
          "演出畫面自行管理翻頁與換歌，退出時回到剛才的歌曲。"
        ]
      },
      {
        version: '0.12.19',
        date: '2026-11-07',
        title: '全螢幕換歌加速',
        bullets: [
          '歌單會在空檔先排好前後相鄰的譜，縮短點按或滑動換歌時的停頓。',
          '移除左右箭頭與翻頁時的邊緣淡光。可左右滑動、點按畫面兩側或使用踏板翻頁。'
        ]
      },
      {
        version: '0.12.18',
        date: '2026-11-07',
        title: '修復樂譜字型與簡化翻頁回饋',
        bullets: [
          '恢復原始簡譜字型並修正連音線字型格式，改善瀏覽器載入與 PDF 內嵌。',
          '字型網址加入版本，避免已安裝或離線版本繼續使用損壞快取。',
          '移除全螢幕翻頁的浮動圓圈箭頭，改用短暫邊緣淡光；譜面保持不動，保留連續翻頁與取消手勢。'
        ]
      },
      {
        version: '0.12.17',
        date: '2026-11-07',
        title: '更穩定的操作與新版歌詞閱讀',
        bullets: [
          '整份歌單維持相同字級，依螢幕安排歌詞欄位，減少翻頁與單字掉到下一行。',
          '側欄開關與翻頁時保持譜面穩定，統一手機歌曲／歌單切換及整張歌單卡片的點按回饋。',
          '依原始演唱語言顯示歌詞並保留譯文對照；鼓手歌名保持簡潔，一般歌單仍保留版本。',
          'TAP 按下即時回饋，節拍器短時間停止後重開可沿用已準備的音訊路徑。',
          '歌曲庫分批顯示結果；改善選單快速開關、鍵盤焦點、曲序拖曳與減少動態設定。'
        ]
      },
      {
        version: '0.12.16',
        date: '2026-11-06',
        title: '操作加速與歌曲庫體驗更新',
        bullets: [
          '改善歌曲庫搜尋、歌單切歌與演出模式翻頁，統一側欄、選單及按鈕的操作回饋。',
          '搜尋顯示命中的歌詞片段，固定呈現作者、版本與語言；支援 Key、BPM、拍號篩選。',
          '登入後跨裝置同步收藏與最近使用；跨搜尋的已選歌曲可統一查看、操作或全部清除。',
          'TAP 與播放／停止按下即回饋，按住保持亮色，避免長按選字與重複觸發。',
          '改善歌詞閱讀與編輯操作，修正首次翻頁提示被個人筆記按鈕遮住。'
        ]
      },
      {
        version: '0.12.11',
        date: '2026-11-04',
        title: "手機斜線鍵依輸入內容判斷",
        bullets: [
          "同一個 / 按鈕：空拍輸入延長拍斜線；已有和弦時接著輸入低音，例如 C/E。",
          "保留字母和弦、級數及低音升降記號操作，不增加按鈕或選單。"
        ]
      },
      {
        version: '0.12.10',
        date: '2026-11-04',
        title: "一鍵更新與開屏版本號",
        bullets: [
          "新版準備完成後顯示「立即更新／稍後」，不用關閉所有分頁。",
          "更新前先儲存目前修改；儲存失敗時保留原畫面。",
          "僅重新載入目前分頁，其他分頁及演出模式不會被自動重載打斷。",
          "開屏動畫顯示目前載入的版本號。"
        ]
      },
      {
        version: '0.12.9',
        date: '2026-11-04',
        title: "精簡右鍵選單與前插操作",
        bullets: [
          "精簡小節右鍵選單，貼上種類與房子設定收進次層。",
          "可在目前小節前插入一小節；點段落標籤可在前方新增段落，包含第一個段落，並直接命名。",
          "前插保留歌單自訂段落順序，支援復原與編輯中的取消操作。",
          "譜面註記與自訂導覽標籤自動顯示單字首字母大寫，例如 Build、To Chorus。"
        ]
      },
      {
        version: '0.12.8',
        date: '2026-11-04',
        title: "更清楚的譜面覆蓋方向",
        bullets: [
          "長清單捲動時，頂部固定顯示歌曲庫、歌單名稱與更新方向箭頭。",
          "明確標示「取用這份譜面」與「這份譜面將被覆蓋」，底部按鈕直接寫出覆蓋目的地；手機主要按鈕獨立一列。",
          "可分別下載目前比對的歌曲庫與歌單版本備份，匯入個人曲庫時新增為歌曲副本。",
          "修正 Safari 選取清單底部選項時整個比對視窗被捲走的情況，兼顧小螢幕與橫向顯示。"
        ]
      },
      {
        version: '0.12.7',
        date: '2026-11-04',
        title: "歌單圖示比對與 iPad 演出修正",
        bullets: [
          "個人歌單也提供曲庫更新提示、實際譜面圖示差異與版本保護同步，支援未登入的本機工作區。",
          "歌單可切換兩行／三行，預設兩行；段落臨時拍號不再影響後續頁面。",
          "右鍵可刪除單一或多個小節並復原，鍵盤新增移除既有齊奏標記的入口。",
          "減少演出翻頁重繪，修正 iPad Safari 返回全螢幕後底部裁切；退出按鈕同時離開演出模式。",
          "總管理員可將同團隊的一般成員升為總管理員，保留擁有者與既有總管理員的權限保護。"
        ]
      },
      {
        version: '0.12.6',
        date: '2026-11-01',
        title: '切歌更順暢與手機控制間距修正',
        bullets: [
          '切歌直接交接 Click，不先關閉再重啟音訊，新歌曲由第一拍開始。',
          '手機歌單、手機橫向與直向演出模式不再重算隱藏樂譜，減少切歌卡頓。',
          '新歌曲啟動期間保留該次啟動，完成後再套用最新設定，選曲與速度立即顯示。',
          '手機拍號與拍點拉開間距，還原速度按鈕保留完整點按空間，不再壓到播放區。'
        ]
      },
      {
        version: '0.12.5',
        date: '2026-11-01',
        title: '鼓手播放、同步與清楚的小節差異',
        bullets: [
          '改善切換 App 後的 Click 原生音訊恢復，開啟時預載音色，並以 Ableton Live Classic 平衡三組音量。',
          '保留一位小數的原生 BPM 輸入，改善手機鍵盤遮擋與收鍵盤後的觸控定位。',
          '一般與演出模式持續接收歌單更新，保留選曲、翻頁位置與播放中的 Click 時序。',
          '歌單加入每首小節高度快捷設定，版本比對忽略等價和弦記法，並以小節顯示真正內容差異。',
          '移除吉他手模式，Capo 放在樂譜 Key 右側，0 不顯示。',
          '不包含其他 App 音樂混音共存功能；背景、鎖屏及聲音輸出仍待實體 iPhone／iPad 確認。'
        ]
      },
      {
        version: '0.12.4',
        date: '2026-10-31',
        title: '點歌名切換 Click 播放／停止',
        bullets: [
          '點目前歌曲可停止 Click，再點一次播放；載入中也能再次點按取消。',
          '點其他歌曲立即切歌並播放；上一首／下一首操作維持直接切歌。'
        ]
      },
      {
        version: '0.12.3',
        date: '2026-10-31',
        title: '緊急修復：Click 跨小節停頓',
        bullets: [
          'Click 聲音改用原生 AudioBufferSourceNode 無縫循環，修正第 4 拍接回第 1 拍的停頓。',
          '拍點顯示跟隨音訊時鐘，速度或音色更新在預定音訊時間接替。',
          '靜音媒體工作階段支援與 Click 聲音分離；行動裝置背景播放仍待實機確認。'
        ]
      },
      {
        version: '0.12.2',
        date: '2026-10-31',
        title: 'Click 播放穩定性與背景播放',
        bullets: [
          '改用整小節媒體循環播放，背景節拍不再依賴頁面計時器。',
          '切換 App 或分頁時保留播放，返回畫面同步拍點；手動停止後保持停止。',
          '新使用者預設 Ableton Live Classic，既有音色選擇仍保留。',
          '換音色時先準備新聲音、顯示載入進度，自動重試一次；失敗時靜默保留原音色。',
          '觸控放開即選曲並防止滑動誤觸，平板與寬螢幕維持一致的底部四鍵排列。',
          'iPhone／iPad 主畫面版本的背景與鎖屏持續播放，仍需實體裝置確認。'
        ]
      },
      {
        version: '0.12.1',
        date: '2026-10-31',
        title: '手機與平板鼓手排版修正',
        bullets: [
          '手機的鼓手模式入口移至歌單標題旁，讓歌曲清單有更多捲動空間。',
          '節拍細分音符保留正確比例，修正橫向模式三連音等符號的對齊。',
          '平板沿用手機橫向操作順序：拍點在上、速度在中，播放、TAP 與上下首集中底部。',
          '加大平板切歌按鈕，並為還原速度保留獨立空間，避免與播放鍵重疊。'
        ]
      },
      {
        version: '0.12.0',
        date: '2026-10-31',
        title: "鼓手模式與演出控制",
        bullets: [
          "從歌單開啟鼓手模式，點歌即播放 Click，可逐首調整節拍細分與重音。",
          "支援 TAP 測速、速度加減與還原，提供 MultiTracks、Drive、Ableton Live Classic 三種 Click 音色。",
          "手機橫向採精簡節拍器與歌曲卡片；大螢幕橫向演出模式保留整張 A4 樂譜與點按翻頁。",
          "MIDI 與鍵盤可自訂 TAP、播放、速度、上下首與樂譜翻頁，MIDI 保留相對值速度旋鈕設定。",
          "支援的瀏覽器以媒體播放類型播放 Click，改善靜音模式無聲；離開頁面仍停止播放。",
          "吉他手模式移至選單，改善模式切換、全螢幕退出與按鍵即時回饋。"
        ]
      },
      {
        version: '0.11.20',
        date: '2026-10-31',
        title: '個人歌曲複製到團隊',
        bullets: [
          '歌曲選單可單首複製，管理歌曲時可勾選多首，一起複製到團隊。',
          '選擇有歌曲編輯權限的團隊，確認後複製並保留個人原譜。',
          '團隊已有對應或同名歌曲時另建副本，不覆蓋既有編排；每次最多 500 首。',
          '沿用視窗過渡與鍵盤操作，改善手機橫向版面；未同步、工作區或權限變更時停止傳送。'
        ]
      },
      {
        version: '0.11.19',
        date: '2026-10-31',
        title: '鍵盤、手機切換與視窗動態',
        bullets: [
          '鍵盤呼出、收合與譜面避讓同步過渡，手動捲動時不再繼續拉動譜面。',
          '輸入模式與手機歌曲／歌單、譜面操作／帳號設定切換加入滑動選取底色與短暫內容過渡。',
          '邀請、分享、成員管理與內部分頁，以及通知、速度和操作選單加入呼出與退場動畫。',
          '修正關閉視窗後仍可能卡住焦點與捲動的情況；鍵盤操作維持即時，並支援減少動態效果。'
        ]
      },
      {
        version: '0.11.18',
        date: '2026-10-30',
        title: '統一鍵盤與樂譜符號排版',
        bullets: [
          '統一和弦、節奏、簡譜鍵盤與顏色選單；手機和平板支援按住放大預覽，桌面收起字元鍵後保留顏色列。',
          '改善手機橫式鍵盤，按鍵區不捲動；進階節奏鍵放入鍵盤，提示不再擠動鍵盤高度。',
          '修正重複 sus、add、alt 與 Slash Bass 升降記號輸入，以及節奏尾端退格後覆寫前音的問題。',
          '密集四和弦小節增加留白，維持等寬小節、原拍位及字高。',
          '校正節奏連桿、叉頭、重音、延音線與三連音括線；三連音數字依可見外框置中。'
        ]
      },
      {
        version: '0.11.17',
        date: '2026-10-30',
        title: '四和弦小節間距調整',
        bullets: [
          '四拍逐拍換和弦的小節保留清楚間距，維持原和弦名稱與拍位。',
          '平均間距時避免再次過度壓窄已縮放的和弦。'
        ]
      },
      {
        version: '0.11.16',
        date: '2026-10-30',
        title: '節奏連桿與 iPad 段落拖曳',
        bullets: [
          '節奏連桿對齊實際符桿，避免 iPad 放大譜面時偏移。',
          '長按段落標籤拖曳時固定譜面，只在靠近預覽邊緣時緩慢捲動。',
          '移除續頁左上角重複歌名。',
          '團隊歌曲轉存個人曲庫保留原歌名，不再附加團隊轉存字樣。'
        ]
      },
      {
        version: '0.11.15',
        date: '2026-10-30',
        title: '譜面儲存提示與手機、iPad 排版',
        bullets: [
          '譜面顯示最後成功編輯時間；切換工作區時列出待儲存歌曲、來源與修改項目。',
          '手機新增歌曲搜尋保留鍵盤上方的清單空間，並隱藏手機版編輯模式按鈕。',
          '相鄰斜線和弦保留清楚間距，同一小節的整拍和弦一致縮放。',
          '退出 iPad 全螢幕後重新校正主畫面與演出畫面的可用高度。'
        ]
      },
      {
        version: '0.11.14',
        date: '2026-10-30',
        title: '深色主題下的演出譜面',
        bullets: [
          '演出和弦譜、歌詞與連續歌詞本維持白紙黑字及原本記譜顏色，操作介面仍可使用深色主題。',
          '保留全螢幕焦點修復，新增進入請求尚未完成時連續恢復焦點的回歸測試。'
        ]
      },
      {
        version: '0.11.13',
        date: '2026-10-30',
        title: 'iPad 全螢幕與和弦鍵盤穩定性',
        bullets: [
          '原生全螢幕以非輸入框接收翻頁按鍵，避免 iPad 的輸入焦點造成退出，保留踏板與回到前景的恢復。',
          '記住選定的字母／級數和弦鍵盤，關閉、進出演出模式與重新載入後不再重設。',
          '空白和弦拍按刪除或 Backspace 返回上一拍，不刪除空白小節。'
        ]
      },
      {
        version: '0.11.12',
        date: '2026-10-29',
        title: "和弦間距與拍號標籤",
        bullets: [
          "改善不同長度和弦的視覺間距，在原拍位附近微調並適度壓縮長和弦，保留小節線與反覆線旁的留白。",
          "拍內和弦與後方整拍和弦保留清楚間隔，3、3& 等拍號標籤跟隨對應和弦置中；延續斜線平衡左右空隙。",
          "提前進拍箭頭不再影響和弦寬度計算，升降記號仍納入避讓；節奏音符、旋律及原始拍點維持不變。"
        ]
      },
      {
        version: '0.11.11',
        date: '2026-10-29',
        title: "和弦拍位與譜列一致性",
        bullets: [
          "和弦改依完整小節的拍位排列，八分音符、四分音符、附點及延長音不再造成和弦前後偏移。",
          "有旋律、有節奏與只有和弦的小節共用拍位與高度；旋律尚未輸入完整、留空或刪除時，和弦位置保持穩定。",
          "保留拍內和弦的細分位置、長和弦避讓與壓縮，以及空拍選取、編輯游標和提前進拍記號。"
        ]
      },
      {
        version: '0.11.10',
        date: '2026-10-29',
        title: "編譜鍵盤、批量貼上與和弦對齊",
        bullets: [
          "電腦版鍵盤支援拖曳、縮放並記住位置與大小；手機和平板置底，編輯中的小節保持可見。",
          "一次複製完整小節，貼上時再選小節、和弦、節奏或簡譜；支援 Command／Ctrl 多選、Shift 連續選取與貼上快捷鍵。",
          "直接輸入 gam 等連續和弦即可辨識拍內和弦；輸入節奏或旋律時即時對齊，保留和弦間距與一致的斜線高度。",
          "小節線在後雙、前雙、終止及一般之間循環，鍵盤顯示目前狀態；虛線選取框與音符箭頭避開樂譜小節線。",
          "修正深色模式記譜對比、三連音休止符轉回一般時值，以及斜線和弦拼寫；保留明確輸入的降六、降七等級數語境。"
        ]
      },
      {
        version: '0.11.9',
        date: '2026-10-29',
        title: "獨立連線判斷與列印專用續頁標記",
        bullets: [
          "啟動、返回 App 與前景使用時獨立確認伺服器連線，不必切換歌曲；連線狀態與快取版本、待同步變更分開顯示。",
          "「續」標記僅在 PDF 與列印頁面顯示，App 現場看譜時隱藏。"
        ]
      },
      {
        version: '0.11.8',
        date: '2026-10-29',
        title: "和弦間距與小節獨立壓縮",
        bullets: [
          "調整一拍一個和弦時的視覺間距，將上標與升降記號一起納入計算。",
          "保留原本字高與和弦寫法，每個小節獨立壓縮，避免長和弦連帶壓扁其他小節。",
          "維持細分拍位置、原譜面結構與 PDF 排版。"
        ]
      },
      {
        version: '0.11.7',
        date: '2026-10-29',
        title: '修正舊版歌曲移出歌單失敗',
        bullets: [
          '修正舊譜載入時補齊預設欄位，導致歌曲無法移出歌單的問題，包含歌單只剩一首歌曲的情況。',
          '保留空歌單、來源歌曲、復原與重做，以及有人同時修改譜面時的保護。'
        ]
      },
      {
        version: '0.11.6',
        date: '2026-10-28',
        title: "邀請體驗、歌詞搜尋與介面修正",
        bullets: [
          "重新設計歌單與專案邀請頁，接上 Google 登入往返及開啟 App 的連續轉場；只有邀請操作會觸發動畫。",
          "專案與歌單列表可直接分享／邀請，工作區選單在外部點選、滑動或切換內容時自動收合。",
          "歌曲庫與加入歌曲支援已儲存的中英文歌詞搜尋，保留歌名、拼音及注音比對。",
          "新用戶歌曲庫預設空白，隱藏內建符號測試頁，保留自己建立的歌曲。",
          "桌面歌曲資訊面板最多 480px，靠近按鈕展開；欄位分頁呈現，矮視窗可捲動內容。",
          "修正深色模式的譜面版本比對、更新方向、範圍說明與確認按鈕對比。"
        ]
      },

      {
        version: '0.11.5',
        date: '2026-10-28',
        title: '還原或主動設定歌曲原始速度',
        bullets: [
          '歌曲庫已有速度時，可在歌單的速度選單直接還原歌曲庫 BPM。',
          '歌曲庫尚未設定速度時，有歌曲編輯權限的人可明確按下「設為歌曲原始速度」；練習調速與進入演出模式都不會自動採用。',
          '只將選定的 BPM 補到來源歌曲，保留其他譜面內容與現有歌單版本；有人同時修改來源時停止寫入，避免覆蓋。',
          '設定原始速度支援全域撤銷；來源寫入失敗時，保留已調整的歌單速度並顯示錯誤。'
        ]
      },

      {
        version: '0.11.4',
        date: '2026-10-28',
        title: '離線啟動與精簡連線提示',
        bullets: [
          '先從依帳號與工作區保存的本機快取開啟已載入過的歌曲、歌單與專案，弱網路時不必等待，也不會先跳回個人區。',
          '既有工具列以小圓點與離線模式／Online 顯示連線狀態，不新增頂部橫幅或高度。',
          '背景自動重連與更新，保留正在看的歌曲；離線期間可看譜，確認登入與最新版本後恢復編輯。',
          '演出模式中暫緩套用新版本，頁面與程式資產保留同一版本，提升離線重開的可靠性。'
        ]
      },

      {
        version: '0.11.3',
        date: '2026-10-28',
        title: '譜面修改時間與左側歌曲更新提示',
        bullets: [
          '版本比對直接並列歌曲庫與歌單中這首歌的最後修改時間，包含日期、秒數及裝置時區。',
          '左側歌單逐首標示歌曲庫有新版、歌單有修改、兩邊都有修改或版本不同待比對；版本一致後標示自動消失。',
          '由伺服器記錄歌單譜面修改時間；改名、排序及演出設定不會改動時間，舊資料缺乏可靠紀錄時明確顯示尚無修改時間。'
        ]
      },

      {
        version: '0.11.2',
        date: '2026-10-28',
        title: '清楚的撤銷提示與穩定的共享狀態',
        bullets: [
          '手機、平板與電腦的撤銷／重做提示改到上方中央；進行中、完成與失敗都在同一則提示原地更新，譜面草稿操作也有回饋。',
          '撤銷／重做保留共享狀態與已展開的參與者區塊；一般歌單內容修改不再清空並重新載入共享資訊，避免閃動。',
          '手動重新整理時保留上一份共享資訊，切換工作區或歌單時則載入對應狀態。'
        ]
      },

      {
        version: '0.11.1',
        date: '2026-10-28',
        title: '精準搜尋、手機導覽與工作區啟動修正',
        bullets: [
          '拼音／注音搜尋排除「待人工」處理標記，完整歌名優先；輸入 dr 或 ㄉㄖ 時，「點燃」排在最前面。',
          '修正手機側欄的「關於／說明」選單在點擊完成前關閉，導致無法開啟的問題。',
          '啟動時持續顯示上次工作區的載入畫面，曲庫與歌單位置還原後才呈現內容；失敗可重試，不先閃個人區。',
          '修正 iPhone 歌單列表的三指撤銷／重做，提早保留手勢、補抓放手位移，並避免排序或名稱欄位焦點阻擋列表操作。'
        ]
      },
      {
        version: '0.11.0',
        date: '2026-10-28',
        title: '全局撤銷與更清爽的工作區',
        bullets: [
          '歌曲排序、移出歌曲、歌單與專案刪除、歸檔及內容編輯可撤銷與重做；每個帳號與歌曲庫在此裝置保留最近 50 步。',
          '刪除專案後可恢復原本歌單分類與共享成員；復原檢查目前權限，保留其他人的後續修改。',
          'iPhone／iPad 可三指左滑撤銷、右滑重做，也可使用原有按鈕與鍵盤快捷鍵；一般文字輸入保留原生撤銷。',
          '專案可置頂，搜尋列空白並離開焦點時自動收起；修正歌曲連續拖曳中斷，支援邊緣捲動，避免根目錄重複顯示共享歌單。',
          '歌曲刪除先封存；明確選擇永久刪除仍不可恢復，並會清除該工作區的撤銷記錄。'
        ]
      },

      {
        version: '0.10.0',
        date: '2026-10-27',
        title: "專案資料夾、智慧搜尋與更順手的譜面操作",
        bullets: [
          "依「專案 → 歌單 → 歌曲」導覽，沒有專案的歌單與專案同層顯示；集中查看成員與權限，保留進入／返回動畫和位置記憶。",
          "歌曲可直接拖曳排序，每列直接調整 Key 與 BPM；頂部保留 Key、個人 Capo 和速度。速度可輸入小數或按加減調整 1 BPM，不使用 Tap，歌單修改只保存在目前副本。",
          "搜尋支援拼音、首字母、注音與忘記切換輸入法的標準注音鍵位；原文字命中優先，字典按需載入。",
          "清楚標示歌曲庫與歌單的更新方向，以並排內容比對差異；修正作者改回原值仍提示變更，移除歌曲庫頂部多餘狀態列，提示不再擠動譜面。",
          "空白小節可關閉為橫線而不移動後方小節，右鍵可清空、關閉及重新開啟，支援復原；Em7-5 自動辨識為 Em7b5。",
          "修正功能鍵模式按鈕重疊與深色 Key 對比，改善平板滑動、目前歌曲焦點，以及手動中斷自動捲動。"
        ]
      },
      {
        version: '0.9.27',
        date: '2026-10-27',
        title: "記住專案位置與流暢歌單導覽",
        bullets: ["同一帳號與瀏覽器重新開啟時，回到上次的專案、聚會與歌曲；聚會歸檔或無法存取時回到上一層專案，整個專案歸檔或無法存取時回到全部歌單。", "進入聚會時向內滑入，返回時反向滑回；右側譜面區先顯示具名載入提示，再呈現下一個聚會。", "歌單、專案與成員列改為獨立滑動，避免拖曳時反覆重繪整頁，並以不透明前景及隱藏操作層修正紅色底層外露；保留上下捲動、長按多選、權限控制與移除確認。"]
      },
      {
        version: '0.9.26',
        date: '2026-10-27',
        title: '修正和弦與小節線載入晃動',
        bullets: ['譜面列的位置與尺寸立即更新，移除載入量測引發的內部排版動畫，修正白紙固定、和弦與小節線左右晃動。', '保留段落選取與提示的顏色回饋。']
      },
      {
        version: '0.9.25',
        date: '2026-10-27',
        title: '穩定載入位置與恢復雙指縮放',
        bullets: ['在首次顯示前完成尺寸量測，開啟或重新整理時直接以正確縮放與置中位置呈現。', '修正從關於／說明返回後雙指縮放失效，歌曲庫與歌單皆重新綁定手勢及尺寸觀察，並清理舊畫面的監聽。']
      },
      {
        version: '0.9.24',
        date: '2026-10-27',
        title: '多選刪除、覆蓋貼上與小節線切換',
        bullets: ['多選小節後按 Delete／Backspace 整批刪除，可一次復原。', '完整小節從目的位置直接覆蓋，保留其他小節的拍號與調性；右鍵仍可選擇貼到前方／後方。', '「|」按鈕循環切換雙小節線、終止線與關閉，手機、平板、桌面一致；反覆記號使用獨立選單。']
      },
      {
        version: '0.9.23',
        date: '2026-10-27',
        title: '歌單個人顯示與頂部留白修正',
        bullets: ['級數、固定調、首調改為目前帳號與瀏覽器的個人選擇，預覽、演出與 PDF 都一致；管理者和唯讀團員互不影響。', '移除團隊歌單工具列上方空白狀態列，保留系統安全區與更新提醒。']
      },
      {
        version: '0.9.22',
        date: '2026-10-27',
        title: '和弦數字上標與級數拼寫修正',
        bullets: ['和弦數字移至右上，m、maj 等英文性質保留在右下，轉位低音依實際字寬排列。', '保留輸入的降六與升五區別，修正不同調性、轉調與斜線低音造成的等音改寫。', '團隊歌單可另存成新歌曲並自訂名稱，保留原曲與歌單連結。']
      },
      {
        version: '0.9.21',
        date: '2026-10-27',
        title: '依實際高度善用一頁空間',
        bullets: ['兩行譜面較滿時適度收緊列距，維持小節高度與完整聲部；預覽、歌單與 PDF 匯出共用分頁，減少最後一行被多聲部前奏擠到下一頁的情況。']
      },
      {
        version: '0.9.20',
        date: '2026-10-27',
        title: '恢復兩行小節高度',
        bullets: ['修正兩行模式中只有和弦的小節被壓成一行，保留預設兩行高度；額外聲部只加高所在列。']
      },
      {
        version: '0.9.19',
        date: '2026-10-26',
        title: '手機面板、縮放定位與俐落互動',
        bullets: [
          '雙指縮放以手指中心定位，手勢期間減少重複排版，放開後保留閱讀位置。',
          '歌曲詳情從底部滑入，可向下拖曳關閉；固定 App 外框，讓內容在內部捲動。',
          '手機歌單與專案統一列表層級、Key／Capo 對齊及移除選單，完善深色配色。',
          '只有和弦的小節保持緊湊，旋律與額外聲部只增加所在列的必要高度。',
          '選單、收合與通知加入短促且可中斷的動態；輸入、切歌與鍵盤操作保持即時，系統減少動態效果即時生效。'
        ]
      },
      {
        version: '0.9.18',
        date: '2026-10-26',
        title: '手機編輯、連續聲部操作與穩定歌單頁數',
        bullets: [
          '手機歌曲資訊分頁與獨立捲動，登入按鈕更容易找到。',
          '主聲部與其他聲部共用記譜鍵盤，可直接修改目前小節的聲部名稱；三種鍵盤的「文字」入口統一放在頂部。',
          '鍵盤依內容收合並適應短螢幕，弱起標記及系統日夜模式切換完整套用介面顏色。',
          '節奏與簡譜靠近和弦；歌單預覽與匯出統一使用保存的編排，修正來回切歌時頁數變動。'
        ]
      },
      {
        version: '0.9.17',
        date: '2026-10-26',
        title: '登入時選擇 Google 帳號',
        bullets: [
          '每次 Google 登入都會顯示帳號選擇，修正登出副帳號後無法改回主帳號的問題。'
        ]
      },
      {
        version: '0.9.16',
        date: '2026-10-26',
        title: '同曲跨歌單的來源版本與衝突判斷',
        bullets: [
          '每份歌單記住自己的來源基準，分辨歌單修改、曲庫新版、雙方衝突與舊版來源未知；Key／Capo 不計入。',
          '未修改的舊副本只能更新歌單，不能覆蓋新版曲庫；雙方衝突須先比對並明確選擇保留版本。',
          '雙向更新保存完整備份，保留演出 Key、個人 Capo 與可用的段落演出順序；其他歌單不自動改寫。'
        ]
      },
      {
        version: '0.9.15',
        date: '2026-10-26',
        title: '演出翻譜穩定性、預覽弱起拍與曲庫即時同步',
        bullets: [
          '演出期間暫緩背景曲譜更新及重新連線同步，斷網時保留目前歌單、歌曲與頁面，退出演出後再補同步。',
          'iPad 主畫面版本定時恢復翻譜器焦點，切回前景立即恢復接收；修正長按放開及滑動後可能連翻兩頁。',
          '新版更新等待已開啟頁面關閉，避免演出途中替換快取或移除舊版離線檔案。',
          '可直接在預覽編輯第 0 小節弱起長度；曲庫更新與他人編輯提示保留正在輸入的預覽草稿與游標。'
        ]
      },
      {
        version: '0.9.14',
        date: '2026-10-26',
        title: '重要改動：歌單譜面可手動同步回歌曲庫',
        bullets: [
          '平常只修改歌單；譜面與曲庫不同時，擁有者／總管理員才會看到「同步回歌曲庫」，預覽差異後再確認更新原曲。只改 Key、Capo 不會觸發。',
          '原曲完整備份保存在 NAS；曲庫或歌單若在確認期間被修改，必須重新預覽。演出 Key、個人 Capo、段落演出順序及其他歌單副本各自保留。',
          '歌單名稱排序辨識中文數字，聚會一、二、三、九、十、十一依數字順序排列。'
        ]
      },
      {
        version: '0.9.11',
        date: '2026-10-23',
        title: '全螢幕雙頁演出、中英混合歌詞與譜面記號擴充',
        bullets: [
          '演出模式會嘗試進入瀏覽器全螢幕；寬螢幕並排兩張 A4、一次翻兩頁，手機與直向平板維持單頁。',
          '新增中文在上、英文在下的逐行混合版，保留原有左右中英對照；閱讀、歌單、演出與 PDF 都會完整保留句對。',
          '整合簡譜多聲部、成組裝飾音、重音與樂句弧線、二分音符三連音、指定遍數和弦，以及未定拍位／調性的原譜和弦。',
          '保留最新歌單導覽、本機備份、NAS 分批查詢與暫時性網路錯誤重試。'
        ]
      },
      {
        version: '0.9.10',
        date: '2026-10-14',
        title: '手機歌單空間優化與本機備份修正',
        bullets: [
          '手機導覽與歌單工具列改為精簡排列；排序、已歸檔歌單與專案管理按需展開，讓列表保留更多滾動空間。',
          '個人工作區備份改用 IndexedDB，支援大型曲庫與頻繁修改歌單 Key，保留寫入驗證與上一版快照復原。',
          '持續支援讀取舊版 localStorage 備份，並修正手機切換至桌面寬度時的側欄位移。'
        ]
      },
      {
        version: '0.9.9',
        date: '2026-09-07',
        title: '同步安全、草稿救援與純 PDF 分享',
        bullets: [
          '手機與平板匯出只分享 PDF 檔案，不再附加標題、文字或網址。',
          '離線同步記錄明確刪除項目，保留其他裝置新增或更新的內容；待同步資料依帳號及曲庫隔離。',
          '團隊編輯新增本機草稿、恢復與衝突確認；畫面錯誤時可重試或下載資料備份。',
          '團隊邀請可從收件匣與通知鈴查看、接受或婉拒，並改善手機管理介面。',
          '編輯器、分享頁與 PDF 工具改為按需載入，搭配離線快取及發布前自動檢查。'
        ]
      },
      {
        version: '0.9.7',
        date: '2026-08-21',
        title: '預覽小節多選與 0.9.6 更新整合',
        bullets: [
          '新增預覽譜面 `Command/Ctrl + click` 多小節選取，右鍵可開啟選取小節的批量操作選單。',
          '選取小節可批量複製／貼上；空白目標會直接填入，非空白目標可選擇貼到前方或後方。',
          '`Option + 1..9` 現在可批量切換所選小節的房子記號；沒有多選時仍保留原本目前小節快捷鍵。',
          '整合 0.9.6 已發布的更新紀錄：小節高度切換、團隊曲庫角色與權限強化、個人匯入、封存／刪除、Realtime 安全檢查與 Bach 節奏幾何修正。'
        ]
      },
      {
        version: '0.9.5',
        date: '2026-07-27',
        title: '分享歌單段落同步修正',
        bullets: [
          '分享歌單與共享專案載入歌曲時，現在會優先使用歌單內的歌曲副本，因此在歌單中新增或刪除段落後，分享對象也會看到同一份段落結構。'
        ]
      },
      {
        version: '0.9.4',
        date: '2026-07-27',
        title: '節奏 lane 點擊修正',
        bullets: [
          '修正點擊已有節奏內容的灰色節奏 lane 時，節奏元件沒有把 click event 傳回預覽編輯器，導致節奏鍵盤沒有打開的問題。'
        ]
      },
      {
        version: '0.9.3',
        date: '2026-07-27',
        title: '節奏鍵盤重新開啟修正',
        bullets: [
          '修正完成預覽輸入後重新點回節奏時，會沿用 lower lane 目標導致節奏鍵盤無法重新打開的問題。'
        ]
      },
      {
        version: '0.9.2',
        date: '2026-07-27',
        title: '預覽記譜編輯細節更新',
        bullets: [
          '新增預覽鍵盤的小節和弦、簡譜與節奏複製／貼上操作，並用更清楚的顏色區分複製與貼上。',
          '更新和弦硬體快捷鍵：Space 到下一拍、Enter 到下一小節、Shift+Space 在目前拍前插入一拍、Shift+Enter 在目前小節前插入小節。',
          '修正簡譜附點與跨拍容量判斷，八分＋四分＋八分現在可以剛好填滿兩拍。',
          '改善簡譜連接線目標、段落標題手動換行與首字母大寫，以及放大預覽時的文字清晰度。'
        ]
      },
      {
        version: '0.9.1',
        date: '2026-07-19',
        title: 'iPad 優先歌單與更順暢的觸控編輯',
        bullets: [
          '統一歌單總覽、曲目內容、加入歌曲與專案管理導覽，並記住自有與共享內容的篩選選擇。',
          '預覽縮放會維持目前譜面位置，手機歌曲資訊也改為緊湊排列，底部鍵盤不再遮住最後小節。',
          '自動修復舊資料的重複小節 ID，連續升降記號也會完整保留，可輸入 E#b、Eb#5 等和弦。',
          '續行顯示可見的分段命名入口，手機長按拖曳段落時不再帶動整張譜面滑動。'
        ]
      },
      {
        version: '0.9.0',
        date: '2026-07-18',
        title: '預覽優先編輯與可導入的歌曲分享',
        bullets: [
          '可直接在譜面預覽編輯和弦、歌曲資訊與段落結構，電腦、iPhone 與 iPad 會使用對應的操作版面。',
          '段落選單支援重新命名、複製到後方與刪除保護，並維持唯一 ID、轉調語意、歌單順序與 Undo 歷史。',
          '可批量選取多首歌曲產生同一條分享連結，逐首預覽和弦譜或歌詞，再一次導入到個人歌庫。',
          '導入衝突改以來源歌曲追蹤，可選擇另存新副本，或保留現有 song ID 並覆蓋分享內容。'
        ]
      },
      {
        version: '0.8.30',
        date: '2026-06-04',
        title: '個人 Capo 儲存狀態與 Key／Capo 行為',
        bullets: [
          '已登入使用者在歌單保存個人 Capo 覆蓋時，會看到更清楚的儲存狀態回饋。',
          '調整改 Key 與既有 Capo 的互動方式，讓實際彈奏 Key 維持在好按的吉他指型上。'
        ]
      },
      {
        version: '0.8.29',
        date: '2026-06-04',
        title: '共享專案管理員（Phase 1）',
        bullets: [
          '專案擁有者現在可在專案分享面板，把已加入的成員提升為「管理員」。',
          '管理員可編輯該專案的共用 Key 並重新排序歌單歌曲，其他成員維持唯讀。'
        ]
      },
      {
        version: '0.8.28',
        date: '2026-06-04',
        title: '修正 token 更新時預覽變空白',
        bullets: [
          '修正 Supabase token 自動更新或切回分頁時，歌單／專案預覽變空白的問題；先前會重新載入 workspace 並在中途清掉目前選取的專案／歌單／歌曲。'
        ]
      },
      {
        version: '0.8.27',
        date: '2026-06-03',
        title: '深色模式對比與手機歌單抽屜捲動',
        bullets: [
          '修正深色模式中看不見的文字 ── ChordMaster 標題、overflow 選單項目，以及位在深色側欄上的專案／歌單名稱。',
          '手機歌單抽屜的專案標題、分享面板、搜尋與排序現在會與歌單列表一起捲動，讓列表有更多空間。'
        ]
      },
      {
        version: '0.8.26',
        date: '2026-06-03',
        title: '永遠開啟自動儲存與 iPad 安全區修正',
        bullets: [
          '自動儲存現在永遠開啟，已移除開／關切換。',
          '分享面板的「重新整理」改為精簡的圖示按鈕，不再佔用整列。',
          '尊重 iOS 安全區邊距，讓 top bar 不再被 iPad 狀態列遮住，並修正 iPad 橫向時歌單選取框尺寸錯誤。'
        ]
      },
      {
        version: '0.8.25',
        date: '2026-06-03',
        title: '歌單導覽、頁碼徽章、演出模式與同步狀態',
        bullets: [
          '歌單預覽新增回到頂部按鈕，點擊任何歌曲的段落／和弦都會切換焦點歌曲並帶動編輯器。',
          '多頁譜面在每一頁右上角顯示清楚的「page x / n」頁碼徽章。',
          '演出模式介面在 2 秒後自動隱藏、觸碰時再出現；專案面板可收合；側欄顯示常駐的同步狀態圖示。'
        ]
      },
      {
        version: '0.8.24',
        date: '2026-06-03',
        title: '預覽新增小節互動與和弦框快捷鍵',
        bullets: [
          '點擊最後一小節後的「+」格可新增小節（可連續），歌曲庫與歌單模式皆適用，新小節會自動聚焦方便直接輸入。',
          '在和弦框中對空白小節按 Backspace 會刪除該小節，`[`、`]`、`\\` 則切換反覆開始／反覆結束／結尾小節記號。'
        ]
      },
      {
        version: '0.8.23',
        date: '2026-06-02',
        title: '歌單版面、側欄捲動與連續預覽',
        bullets: [
          '精簡歌單面板標題列（新增歌單「+」移到搜尋旁，分享按鈕移到專案名稱列）。',
          '修正側欄歌曲／歌單列表被裁切的問題，並還原連續的整份歌單預覽。',
          '編輯器主要列改為 標題／Key／Tempo／拍號／Shuffle（Capo 移到進階），並統一和弦為無襯線字型。'
        ]
      },
      {
        version: '0.8.22',
        date: '2026-06-02',
        title: '精簡側欄與節奏排版優化',
        bullets: [
          '精簡側欄，並優化節奏列的排版。'
        ]
      },
      {
        version: '0.8.21',
        date: '2026-06-01',
        title: '段落「+」新增鈕常駐顯示',
        bullets: [
          '段落「+」新增鈕現在會固定顯示在右側，即使段落數量多到溢出整列也不會被推出畫面。',
          '行內「+」現在歌曲庫編輯也可用，不再只限歌單模式。'
        ]
      },
      {
        version: '0.8.20',
        date: '2026-06-01',
        title: '原生 PDF 匯出、個人帳號 Capo 與分享給聯絡人',
        bullets: [
          'iPad 改用 Filesystem + 分享面板匯出 PDF（WKWebView 會忽略 jsPDF 的直接下載）。',
          '已登入使用者每個歌單都會以帳號為單位記住 Capo，並可直接分享給先前分享過的聯絡人，搭配 App 內鈴鐺通知。',
          '切換分頁／離開 App 時會把未存編輯寫入 pendingSync，讓雲端優先重載時合併而非丟失；另含 Nashville 後綴對齊與擁擠和弦間距修正。'
        ]
      },
      {
        version: '0.8.10',
        date: '2026-05-30',
        title: '專案 (Projects) 層、分享與加入專案後續修正（0.8.10–0.8.19）',
        bullets: [
          '新增歌單之上的專案層（CRUD、iOS 風格滑動封存、兩層導覽），並支援每個專案的分享連結與「加入專案」流程。',
          '可深入已加入的專案唯讀檢視歌單，並串接初始 workspace 載入，同時修正 Capo 編輯與返回專案的問題。',
          '雲端同步改為平行化，保留斜線和弦的低音拼法，並修正多個切換歌曲時的預覽焦點／閃爍問題。'
        ]
      },
      {
        version: '0.8.8',
        date: '2026-05-28',
        title: 'iPadOS 歌單細節優化',
        bullets: [
          'iPadOS 歌單細節優化，包含演出模式翻頁按鍵修正，以及更好的 iPad Safari 翻頁焦點捕捉。'
        ]
      },
      {
        version: '0.8.7',
        date: '2026-05-26',
        title: '複合拍子簡譜修正、多小節休止符、和弦排版優化',
        bullets: [
          '修正 6/8 等複合拍子簡譜在第一拍以後的音會溢出小節線的問題。',
          '新增多小節休止符記號 ── 在和弦欄位輸入 `|N|` (例如 `|4|`) 即可顯示 N 個小節休止。',
          '單和弦小節，以及第 1+3 拍兩個和弦的小節，不再自動壓縮，和弦會以原始大小從拍點開始顯示。',
          '小節工具列的 1234 / ♬ 圖示改成「簡譜」/「節奏」文字，並把兩者調整為相鄰排列。'
        ]
      },
      {
        version: '0.8.6',
        date: '2026-05-25',
        title: '桌面歌單流程與演出模式翻頁',
        bullets: [
          '桌面歌單模式改為 List、Detail、Add Songs 分層面板，歌單變多時更容易管理。',
          '點擊歌單內歌曲時，右側預覽會直接定位到該歌曲。',
          '演出模式現在可點螢幕左半邊或右半邊快速翻頁。'
        ]
      },
      {
        version: '0.8.5',
        date: '2026-05-19',
        title: '完整歌單預覽捲動',
        bullets: [
          '新增完整歌單預覽捲動，可在主預覽區檢視整份歌單。'
        ]
      },
      {
        version: '0.8.4',
        date: '2026-05-07',
        title: '團隊邀請與手機節奏修復',
        bullets: [
          'Team Invite 接受失敗時會顯示 Supabase 回傳的實際原因，不再只顯示泛用錯誤。',
          'workspace 切換列會去除重複 personal library，並新增 migration 合併既有重複個人區、避免之後再重複建立。',
          '修正手機窄版節奏列中，compact 三連音數字被裁切或顯示不完整的問題。'
        ]
      },
      {
        version: '0.8.3',
        date: '2026-05-06',
        title: 'Key 命名與段落焦點修復',
        bullets: [
          '修正 `Bb` 在右側預覽或 key 同步流程中顯示成 `A#` 的問題。',
          'key 轉調結果現在會限制在 KeyPicker 的正式命名清單內。',
          '新增段落後會先聚焦段落標題欄位，不再直接跳到第一個和弦輸入框。'
        ]
      },
      {
        version: '0.8.2',
        date: '2026-05-06',
        title: '排練輸入修復',
        bullets: [
          '改善 TAP tempo，TAP 按鈕會即時顯示偵測 BPM，但拍擊時不再觸發整個 metadata 區塊重 render。',
          '版本與翻譯欄位新增歌曲庫既有值建議，並修正這些欄位無法輸入空白鍵的問題。',
          '修正 Segno / Coda 導覽記號與小節數重疊時，由導覽記號優先顯示。'
        ]
      },
      {
        version: '0.8.1',
        date: '2026-05-05',
        title: '搜尋正規化更新',
        bullets: [
          '改善 Song Library、Setlist 與加入歌曲搜尋的文字正規化。',
          '搜尋時 `你` 和 `祢` 會視為同一個字，符合敬拜歌曲常見用字差異。',
          '搜尋時會透過 OpenCC 統一簡繁文字，讓簡體與繁體可互相命中。'
        ]
      },
      {
        version: '0.8.0',
        date: '2026-05-05',
        title: '歌曲層級 YouTube Reference 播放器',
        bullets: [
          '新增歌曲層級樂團版本與歌手版本 reference，可保存 YouTube URL、reference 原調與 BPM，並支援整理、匯入、同步與分享資料保留。',
          '新增底部 mini player，歌曲模式、歌單預覽與 Performance Mode 都可開啟，並支援樂團 / 歌手切換、播放 / 暫停、前後跳秒與 YouTube fallback。',
          '新增 BPM 式練習速度控制、TAP tempo、體感 BPM、reference key 對目前譜面 key 的半音差，以及更清楚的 Transpose 插件提示。',
          '改善 Reference metadata UI 與窄螢幕排版，避免 URL、Key、BPM、TAP 控制重疊或被吃掉。'
        ]
      },
      {
        version: '0.7.0',
        date: '2026-04-23',
        title: '雲端同步、共同歌單、演出模式與 PDF 匯出更新',
        bullets: [
          '新增 Supabase 登入與同步基礎、歌曲 / 歌單公開唯讀分享、分享連結 Edge Functions，以及已加入 shared setlist 載入流程。',
          '新增 shared setlist 成員管理、個人 Key / Capo / 顯示覆蓋、完整共享歌單歌曲細節，並改善分享匯入與登入導向流程。',
          '新增 Performance Mode 入口、行動版演出控制、PDF 匯出取消按鈕，以及更適合大型或行動裝置歌單的 single-canvas PDF 匯出流程。',
          '改善 responsive editor / sidebar、picker overlays、歌詞分頁密度、譜面小節編號位置，以及多個 performance mode 穩定性問題。'
        ]
      },
      {
        version: '0.6.0',
        date: '2026-04-09',
        title: '服事歌單、共用 Key / Capo 控制器與緊湊編輯列更新',
        bullets: [
          '新增 Service Setlist，可為每個 SetlistSong 保留獨立覆蓋設定，並支援整份歌單的顯示模式與歌詞控制。',
          '全站統一 KeyPicker / CapoPicker，並把一般歌曲與服事歌單模式的上方資訊列整理成更緊湊的工具列。',
          '改善 setlist 預覽聯動、側邊欄加入歌曲流程，以及多處 editor / preview 的量測與版面問題。'
        ]
      },
      {
        version: '0.5.0',
        date: '2026-04-04',
        title: '段落轉調、弱起拍與 editor / preview 聯動更新',
        bullets: [
          '新增段落轉調，可讓後續段落一起承接新的 key，預覽也會顯示對應的 `Key: X` 標示。',
          '新增 editor-only 弱起拍 0 小節流程，並可在預覽第一小節前呈現弱起內容。',
          '改善升降記號距離、段落拖曳後的 key 繼承、以及 editor / preview 的轉調同步。'
        ]
      },
      {
        version: '0.3.0',
        date: '2026-04-03',
        title: '簡譜流程、標籤與小節數更新',
        bullets: [
          '新增簡譜複製 / 貼上、升降記號、共用 bar label、從中間小節拆段落與小節數顯示模式。',
          '改善簡譜間距、時值切換、和弦 / 節奏對齊與快捷鍵行為。',
          '同步更新 README 與操作說明，讓文件和當時的編輯流程一致。'
        ]
      },
      {
        version: '0.1.0',
        date: '2026-04-01',
        title: '版本號、關於頁與說明頁',
        bullets: [
          '新增可見版本號，前端現在直接讀取專案版本設定。',
          '加入 About 頁與說明頁，集中放產品定位、使用方式與備份提醒。',
          '之後每次新增功能時，只要同步 bump 專案版本即可。'
        ]
      }
    ]
  }
};

export const getLocalizedAppMeta = (language: AppLanguage) => localizedMeta[language];
