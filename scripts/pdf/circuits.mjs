// quantikz redraws of the text diagrams, keyed by a fragment unique to each.
export const circuits = [
  [
    "|a ⊕ b⟩",
    String.raw`\lstick{$\ket{a}$} & \ctrl{1} & \rstick{$\ket{a}$} \\
\lstick{$\ket{b}$} & \targ{} & \rstick{$\ket{a \oplus b}$}`,
  ],
  [
    "V†",
    String.raw`\lstick{$q_1$} & & \ctrl{1} & & \ctrl{1} & \ctrl{2} & \\
\lstick{$q_2$} & \ctrl{1} & \targ{} & \ctrl{1} & \targ{} & & \\
\lstick{$q_3$} & \gate{V} & & \gate{V^\dagger} & & \gate{V} &`,
  ],
  [
    "U_f",
    String.raw`\lstick{$\ket{0}$} & & \gate{H} & \gate[2]{U_f} & \gate{H} & \meter{} \\
\lstick{$\ket{0}$} & \gate{X} & \gate{H} & & \gate{H} &`,
  ],
];
