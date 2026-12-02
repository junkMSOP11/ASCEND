-- ASCEND · Stage 2 · Exercise library bawaan (user_id NULL, read-only untuk pengguna)

insert into public.exercises (user_id, name, category, measure, uses_load, description) values
  (null, 'Push-up',       'push',    'reps',     false, 'Turun dari posisi plank hingga dada mendekati lantai, lalu dorong kembali. Jaga tubuh tetap lurus.'),
  (null, 'Pull-up',       'pull',    'reps',     false, 'Tarik tubuh ke atas hingga dagu melewati palang, lalu turun dengan terkontrol.'),
  (null, 'Squat',         'legs',    'reps',     false, 'Turunkan pinggul seperti duduk di kursi, jaga tumit tetap menapak, lalu berdiri kembali.'),
  (null, 'Reverse lunge', 'legs',    'reps',     false, 'Melangkah mundur, turunkan lutut belakang mendekati lantai, lalu kembali ke posisi awal.'),
  (null, 'Plank',         'core',    'duration', false, 'Tahan posisi lurus dari kepala hingga tumit. Catat durasi dalam detik.'),
  (null, 'Backpack row',  'pull',    'reps',     true,  'Tarik beban ransel ke arah pinggang dengan siku dekat badan, lalu kembali perlahan.'),
  (null, 'Glute bridge',  'legs',    'reps',     false, 'Angkat pinggul dari lantai hingga tubuh lurus dari bahu ke lutut, tahan sebentar.'),
  (null, 'Pike push-up',  'push',    'reps',     false, 'Dari posisi pike, turunkan kepala ke arah lantai di antara tangan, lalu dorong kembali.'),
  (null, 'Dead bug',      'core',    'reps',     false, 'Berbaring telentang, gerakkan lengan dan kaki berlawanan secara bergantian dengan punggung bawah menempel lantai.'),
  (null, 'Calf raise',    'legs',    'reps',     false, 'Angkat tumit setinggi mungkin lalu turunkan perlahan. Bisa dilakukan di tepi anak tangga.')
on conflict do nothing;
