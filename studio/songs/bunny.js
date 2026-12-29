// "That's NOT a Bunny!": the words, the tune and who sings what. Everything after "SONG =" is plain JSON, because
// autopilot/sing.py reads it too: it records the words and puts them on the notes (songs/bunny.mp3).
// A phrase: what is said, and the same in syllables ("bun-" goes on in the next one).
// A line: one bar of four beats; notes are [beat, note, beats long, phrase, syllable].
export const SONG = {
  "bars": 17,
  "beat": 0.5,
  "voices": {"hamster": "Leda", "bear": "Fenrir", "pig": "Zephyr", "elephant": "Puck"},
  "styles": {
    "hamster": "a tiny, very excited cartoon hamster leading a sing-along for small children, bright and bouncy, half singing, every word very clear",
    "bear": "a big, cuddly, happy cartoon bear in a sing-along for small children, deep and jolly, half singing, every word very clear",
    "pig": "a cheeky, giggly cartoon pig in a sing-along for small children, bright and bouncy, half singing, every word very clear",
    "elephant": "a goofy, joyful cartoon elephant in a sing-along for small children, half singing, every word very clear"
  },
  "phrases": {
    "box": ["Who's in the box?", "Who's in the box?"],
    "know": ["We don't know!", "We don't know!"],
    "wiggle": ["Wiggle, wiggle, here we go!", "Wig- gle, wig- gle, here we go!"],
    "uhoh": ["Uh-oh!", "Uh- oh!"],
    "ears": ["Two long ears!", "Two long ears!"],
    "isit": ["Is it a bunny?", "Is it a bun- ny?"],
    "hop": ["Hop, hop, hop!", "Hop, hop, hop!"],
    "count": ["Three, two, one!", "Three, two, one!"],
    "not": ["That's not a bunny!", "That's NOT a bun- ny!"],
    "iam": ["I'm a hippo, and I hop!", "I'm a hip- po, and I hop!"],
    "hoppy": ["Hoppy hippo, hop!", "Hop- py hip- po, hop!"],
    "stomp": ["Hoppy hippo, stomp, stomp, stomp!", "Hop- py hip- po, stomp, stomp, stomp!"],
    "nono": ["Not a bunny, no, no, no!", "Not a bun- ny, no, no, no!"],
    "that": ["Who's that?", "Who's that?"]
  },
  "lines": [
    {"bar": 1, "who": ["hamster"], "up": 0, "band": "thin", "chords": ["C", "C", "F", "F"], "notes": [[0, 79, 0.48, "box", 0], [0.5, 76, 0.24, "box", 1], [0.75, 76, 0.24, "box", 2], [1, 79, 0.8, "box", 3], [2, 81, 0.48, "box", 0], [2.5, 77, 0.24, "box", 1], [2.75, 77, 0.24, "box", 2], [3, 81, 0.8, "box", 3]]},
    {"bar": 2, "who": ["pig", "bear", "elephant"], "up": 0, "band": "thin", "clap": [3, 3.5], "chords": ["G", "G", "G", "G"], "notes": [[0, 79, 0.85, "know", 0], [1, 77, 0.85, "know", 1], [2, 74, 0.8, "know", 2]]},
    {"bar": 3, "who": ["hamster", "pig", "bear", "elephant"], "up": 0, "band": "full", "chords": ["C", "C", "F", "F"], "notes": [[0, 79, 0.48, "box", 0], [0.5, 76, 0.24, "box", 1], [0.75, 76, 0.24, "box", 2], [1, 79, 0.8, "box", 3], [2, 81, 0.48, "box", 0], [2.5, 77, 0.24, "box", 1], [2.75, 77, 0.24, "box", 2], [3, 81, 0.8, "box", 3]]},
    {"bar": 4, "who": ["hamster", "pig", "bear", "elephant"], "up": 0, "band": "full", "chords": ["G", "G", "C", "C"], "notes": [[0, 79, 0.48, "wiggle", 0], [0.5, 77, 0.45, "wiggle", 1], [1, 79, 0.48, "wiggle", 2], [1.5, 77, 0.45, "wiggle", 3], [2, 76, 0.48, "wiggle", 4], [2.5, 74, 0.48, "wiggle", 5], [3, 72, 0.8, "wiggle", 6]]},
    {"bar": 5, "who": ["hamster", "pig", "bear", "elephant"], "up": 0, "spoken": true, "notes": [[2, 76, 0.45, "uhoh", 0], [2.6, 72, 0.9, "uhoh", 1]]},
    {"bar": 6, "who": ["hamster"], "up": 0, "notes": [[0, 69, 0.8, "ears", 0], [1, 72, 0.8, "ears", 1], [2, 76, 1.3, "ears", 2]]},
    {"bar": 7, "who": ["hamster", "pig", "bear", "elephant"], "up": 0, "notes": [[0, 69, 0.48, "isit", 0], [0.5, 69, 0.24, "isit", 1], [0.75, 69, 0.24, "isit", 2], [1, 72, 0.48, "isit", 3], [1.5, 76, 0.45, "isit", 4], [2, 72, 0.48, "isit", 0], [2.5, 72, 0.24, "isit", 1], [2.75, 72, 0.24, "isit", 2], [3, 76, 0.48, "isit", 3], [3.5, 81, 0.45, "isit", 4]]},
    {"bar": 8, "who": ["hamster", "pig", "bear", "elephant"], "up": 0, "notes": [[0, 69, 0.7, "hop", 0], [1, 72, 0.7, "hop", 1], [2, 76, 0.7, "hop", 1], [3, 81, 0.7, "hop", 2]]},
    {"bar": 9, "who": ["hamster", "pig", "bear", "elephant"], "up": 0, "spoken": true, "notes": [[0, 72, 0.85, "count", 0], [1, 74, 0.85, "count", 1], [2, 77, 0.9, "count", 2]]},
    {"bar": 11, "big": true, "who": ["hamster", "pig", "bear", "elephant"], "up": 0, "band": "full", "chords": ["C", "C", "G", "C"], "notes": [[0, 79, 0.85, "not", 0], [1, 79, 0.85, "not", 1], [2, 77, 0.45, "not", 2], [2.5, 74, 0.48, "not", 3], [3, 72, 0.85, "not", 4]]},
    {"bar": 12, "who": ["hippo"], "up": 0, "band": "toy", "chords": ["C", "C", "F", "C"], "notes": [[0, 72, 0.48, "iam", 0], [0.5, 72, 0.45, "iam", 1], [1, 76, 0.48, "iam", 2], [1.5, 79, 0.45, "iam", 3], [2, 77, 0.48, "iam", 4], [2.5, 74, 0.45, "iam", 5], [3, 72, 0.8, "iam", 6]]},
    {"bar": 13, "who": ["hamster", "pig", "bear", "elephant"], "up": 0, "band": "full", "clap": [3, 3.5], "chords": ["G", "G", "C", "C"], "notes": [[0, 79, 0.48, "hoppy", 0], [0.5, 77, 0.45, "hoppy", 1], [1, 74, 0.48, "hoppy", 2], [1.5, 77, 0.45, "hoppy", 3], [2, 76, 0.75, "hoppy", 4]]},
    {"bar": 14, "who": ["hamster", "pig", "bear", "elephant", "hippo"], "up": 2, "band": "full", "chords": ["C", "C", "F", "F"], "notes": [[0, 79, 0.48, "stomp", 0], [0.5, 76, 0.45, "stomp", 1], [1, 72, 0.48, "stomp", 2], [1.5, 76, 0.45, "stomp", 3], [2, 77, 0.48, "stomp", 4], [2.5, 77, 0.48, "stomp", 5], [3, 81, 0.8, "stomp", 6]]},
    {"bar": 15, "who": ["hamster", "pig", "bear", "elephant", "hippo"], "up": 2, "band": "full", "chords": ["G", "G", "C", "C"], "notes": [[0, 79, 0.48, "nono", 0], [0.5, 79, 0.24, "nono", 1], [0.75, 77, 0.48, "nono", 2], [1.25, 74, 0.6, "nono", 3], [2, 76, 0.45, "nono", 4], [2.5, 74, 0.45, "nono", 5], [3, 72, 0.85, "nono", 6]]},
    {"bar": 16, "who": ["hamster", "pig", "bear", "elephant", "hippo"], "up": 0, "spoken": true, "notes": [[2.6, 74, 0.45, "that", 0], [3.1, 79, 0.75, "that", 1]]}
  ]
};
