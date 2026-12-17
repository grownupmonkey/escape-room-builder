/* Sample trilingual game + Game Wizard generator */
(function (g) {
  const uid = p => (p || 'id') + '_' + Math.random().toString(36).slice(2, 8);
  const T3 = (en, fr, es) => ({ en, fr, es });

  function blankGame() {
    const sid = uid('scene'), rid = uid('room');
    return {
      id: uid('game'), version: 1, title: T3('My Escape Room', 'Mon escape game', 'Mi sala de escape'), description: T3('', '', ''),
      languages: ['en', 'fr', 'es'], defaultLang: 'en', theme: 'midnight', timerMinutes: 30, hintPenalty: 30, transition: 'fade', scoreTable: true,
      guide: { name: T3('Lumi', 'Lumi', 'Lumi'), colors: {}, pedestal: 'cobble' },
      intro: [], outro: T3('You made it out!', 'Vous êtes sorti !', '¡Lo lograste!'), loseText: T3('The clock ran out… try again!', 'Le temps est écoulé… réessayez !', 'Se acabó el tiempo… ¡inténtalo de nuevo!'),
      items: [], combos: [], puzzles: [],
      rooms: [{ id: rid, name: T3('Room 1', 'Salle 1', 'Sala 1') }],
      scenes: [{ id: sid, roomId: rid, name: T3('Start', 'Départ', 'Inicio'), bg: { type: 'preset', value: 'classroom' }, objects: [], onEnter: [], hint: T3('', '', '') }],
      startScene: sid
    };
  }

  function sampleGame() {
    const G = blankGame();
    Object.assign(G, {
      title: T3('Escape the Classroom', 'Évade-toi de la classe', 'Escapa del aula'),
      description: T3('The bell rang, the door locked, and everyone else has gone home. Solve the puzzles before the janitor locks the school for the night!',
        'La cloche a sonné, la porte s’est verrouillée et tout le monde est parti. Résolvez les énigmes avant que le concierge ne ferme l’école pour la nuit !',
        'Sonó el timbre, la puerta se cerró y todos se fueron a casa. ¡Resuelve los acertijos antes de que el conserje cierre la escuela por la noche!'),
      timerMinutes: 20, theme: 'midnight',
      intro: [
        { speaker: 'guide', text: T3("Psst! Over here! I'm Lumi, the school's resident spirit of curiosity.", 'Psst ! Par ici ! Je suis Lumi, l’esprit de la curiosité qui hante cette école.', '¡Psst! ¡Por aquí! Soy Lumi, el espíritu de la curiosidad de esta escuela.') },
        { speaker: 'guide', text: T3("You're locked in! Look around, click on things, and collect items. If you get stuck, press the 💡 Hint button.", 'Vous êtes enfermé ! Regardez partout, cliquez sur les objets et ramassez-les. Si vous êtes bloqué, appuyez sur 💡 Indice.', '¡Estás encerrado! Mira a tu alrededor, haz clic en las cosas y recoge objetos. Si te atascas, pulsa 💡 Pista.') },
        { speaker: 'narrator', text: T3('The clock on the wall ticks loudly…', 'L’horloge au mur fait un tic-tac bruyant…', 'El reloj de la pared hace tictac con fuerza…') }
      ],
      outro: T3('You burst out of the school into the cool evening air. Lumi waves goodbye from the window. Brilliant work!', 'Vous sortez de l’école dans l’air frais du soir. Lumi vous salue depuis la fenêtre. Bravo !', 'Sales de la escuela al aire fresco de la tarde. Lumi te saluda desde la ventana. ¡Excelente trabajo!')
    });
    const R1 = G.rooms[0]; R1.name = T3('Classroom', 'Salle de classe', 'Aula');
    const R2 = { id: uid('room'), name: T3('Hallway', 'Couloir', 'Pasillo') }; G.rooms.push(R2);
    G.items = [
      { id: 'key', icon: 'key', name: T3('Brass key', 'Clé en laiton', 'Llave de latón'), desc: T3('It says "DOOR".', 'Elle porte l’inscription « PORTE ».', 'Dice «PUERTA».') },
      { id: 'flash', icon: '🔦', name: T3('Flashlight (no battery)', 'Lampe (sans pile)', 'Linterna (sin pila)'), desc: T3('Needs a battery.', 'Il faut une pile.', 'Necesita una pila.') },
      { id: 'battery', icon: '🔋', name: T3('Battery', 'Pile', 'Pila'), desc: T3('Fully charged.', 'Chargée à bloc.', 'Totalmente cargada.') },
      { id: 'torch', icon: '💡', name: T3('Working flashlight', 'Lampe qui marche', 'Linterna encendida'), desc: T3('Bright!', 'Lumineux !', '¡Brillante!') }
    ];
    G.combos = [{ a: 'flash', b: 'battery', result: 'torch' }];
    const P = g.PUZZLES;
    G.puzzles = [
      { id: 'pz_safe', type: 'combination', title: T3("Teacher's safe", 'Coffre du professeur', 'Caja fuerte del profesor'), prompt: T3('A four-digit code. Time is the key…', 'Un code à quatre chiffres. Le temps est la clé…', 'Un código de cuatro dígitos. El tiempo es la clave…'),
        hint: T3('The wall clock stopped. Read its time as four digits.', 'L’horloge s’est arrêtée. Lisez l’heure en quatre chiffres.', 'El reloj se detuvo. Lee su hora como cuatro dígitos.'), config: { code: '0427' },
        onSolve: [{ type: 'message', text: T3('Click! Inside is a brass key.', 'Clic ! À l’intérieur, une clé en laiton.', '¡Clic! Dentro hay una llave de latón.') }, { type: 'give', item: 'key' }] },
      { id: 'pz_pc', type: 'cipher', title: T3('Locked computer', 'Ordinateur verrouillé', 'Computadora bloqueada'), prompt: T3('The password is scrambled. A sticky note says "shift 3". Turn the wheel to decode it.', 'Le mot de passe est brouillé. Un post-it dit « décalage 3 ». Tournez la roue pour le décoder.', 'La contraseña está codificada. Una nota dice «desplazar 3». Gira la rueda para descifrarla.'),
        hint: T3('Move each letter back three places in the alphabet: D→A.', 'Reculez chaque lettre de trois places : D→A.', 'Mueve cada letra tres lugares atrás: D→A.'), config: { shift: 3, answer: T3('LIBRARY', 'BIBLIOTHEQUE', 'BIBLIOTECA') },
        onSolve: [{ type: 'flag', flag: 'pc_on' }, { type: 'message', text: T3('The screen reads: "Spare battery hidden in the plant pot."', 'L’écran affiche : « Pile de secours cachée dans le pot de fleurs. »', 'La pantalla dice: «Pila de repuesto escondida en la maceta».') }] },
      { id: 'pz_pipes', type: 'pipes', title: T3('Hydraulic exit door', 'Porte hydraulique', 'Puerta hidráulica'), prompt: T3('The exit runs on water pressure. Reconnect the pipes!', 'La sortie fonctionne à la pression d’eau. Reconnectez les tuyaux !', 'La salida funciona con presión de agua. ¡Reconecta las tuberías!'),
        hint: T3('Start at the 💧 on the left and work toward the tap on the right.', 'Partez de la 💧 à gauche et avancez vers le robinet à droite.', 'Empieza en la 💧 de la izquierda y avanza hacia el grifo de la derecha.'), config: P.genPipes(5, 4242),
        onSolve: [{ type: 'sound', sound: 'creak' }, { type: 'win' }] },
      { id: 'pz_lockers', type: 'memory', title: T3('Lost & found', 'Objets trouvés', 'Objetos perdidos'), prompt: T3('Match the pairs to tidy the box.', 'Associez les paires pour ranger la boîte.', 'Empareja los objetos para ordenar la caja.'), hint: T3('Remember where each picture was!', 'Retenez où se trouve chaque image !', '¡Recuerda dónde estaba cada imagen!'),
        config: { faces: ['🧦', '📐', '🎒', '🧢', '📏', '🖍️'] }, onSolve: [{ type: 'message', text: T3('At the bottom of the box: a flashlight!', 'Au fond de la boîte : une lampe de poche !', 'En el fondo de la caja: ¡una linterna!') }, { type: 'give', item: 'flash' }] }
    ];
    const s1 = G.scenes[0]; const s2id = uid('scene'), s3id = uid('scene');
    Object.assign(s1, { name: T3('Classroom', 'Salle de classe', 'Aula'), bg: { type: 'preset', value: 'classroom' }, hint: T3('Check the clock, then go look at the teacher’s desk.', 'Regardez l’horloge, puis allez voir le bureau du professeur.', 'Mira el reloj y luego ve al escritorio del profesor.'),
      objects: [
        { id: 'o_clock', icon: 'clock', ground: 'wall', x: 50, y: 30, w: 7, label: T3('Clock', 'Horloge', 'Reloj'), actions: [{ type: 'message', text: T3('The clock has stopped at 4:27.', 'L’horloge est arrêtée à 4 h 27.', 'El reloj se detuvo a las 4:27.') }] },
        { id: 'o_desk', icon: 'desk', x: 28, y: 92, w: 24, label: T3("Teacher's desk", 'Bureau du professeur', 'Escritorio del profesor'), actions: [{ type: 'goto', scene: s2id }] },
        { id: 'o_box', icon: 'crate', x: 60, y: 94, w: 9, label: T3('Lost & found box', 'Boîte des objets trouvés', 'Caja de objetos perdidos'), actions: [{ type: 'puzzle', puzzle: 'pz_lockers' }], once: false },
        { id: 'o_plant', icon: 'plant', x: 92, y: 90, w: 9, label: T3('Plant', 'Plante', 'Planta'), condition: { type: 'flag', value: 'pc_on' }, lockedText: T3('Just a dusty plant… or is it?', 'Juste une plante poussiéreuse… ou pas ?', 'Solo una planta polvorienta… ¿o no?'),
          actions: [{ type: 'message', text: T3('You dig in the soil and find a battery!', 'Vous creusez la terre et trouvez une pile !', '¡Excavas en la tierra y encuentras una pila!') }, { type: 'give', item: 'battery' }, { type: 'flag', flag: 'got_battery' }], hideIf: '' },
        { id: 'o_door', icon: 'door', x: 80, y: 69, w: 17, label: T3('Classroom door', 'Porte de la classe', 'Puerta del aula'), hideIf: 'door_open', condition: { type: 'item', value: 'key' }, consume: true,
          lockedText: T3('Locked. The keyhole is brass.', 'Verrouillée. La serrure est en laiton.', 'Cerrada. La cerradura es de latón.'), actions: [{ type: 'sound', sound: 'creak' }, { type: 'flag', flag: 'door_open' }, { type: 'goto', scene: s3id }] },
        { id: 'o_door2', icon: '🚪', x: 80, y: 69, w: 11, label: T3('To the hallway', 'Vers le couloir', 'Al pasillo'), showIf: 'door_open', actions: [{ type: 'goto', scene: s3id }] }
      ] });
    G.scenes.push({ id: s2id, roomId: R1.id, name: T3("Teacher's desk", 'Bureau du professeur', 'Escritorio del profesor'), bg: { type: 'preset', value: 'office' }, hint: T3('The safe needs a time; the computer needs decoding.', 'Le coffre veut une heure ; l’ordinateur veut être décodé.', 'La caja fuerte quiere una hora; la computadora, descifrarse.'),
      objects: [
        { id: 'o_safe', icon: 'safe', x: 30, y: 92, w: 18, label: T3('Safe', 'Coffre-fort', 'Caja fuerte'), actions: [{ type: 'puzzle', puzzle: 'pz_safe' }] },
        { id: 'o_pc', icon: 'computer', x: 62, y: 88, w: 20, label: T3('Computer', 'Ordinateur', 'Computadora'), actions: [{ type: 'puzzle', puzzle: 'pz_pc' }] },
        { id: 'o_mug', icon: 'mug', x: 80, y: 92, w: 7, label: T3('Mug', 'Tasse', 'Taza'), actions: [{ type: 'message', text: T3('"World’s Okayest Teacher". The coffee is cold.', '« Prof presque parfait ». Le café est froid.', '«El profe más regular del mundo». El café está frío.') }] },
        { id: 'o_back1', icon: '⬇️', arrow: true, x: 50, y: 99, w: 5, label: T3('Back', 'Retour', 'Atrás'), actions: [{ type: 'goto', scene: s1.id }] }
      ] });
    G.scenes.push({ id: s3id, roomId: R2.id, name: T3('Dark hallway', 'Couloir sombre', 'Pasillo oscuro'), bg: { type: 'preset', value: 'lab' }, hint: T3('You need light. Combine the flashlight with a battery.', 'Il vous faut de la lumière. Combinez la lampe avec une pile.', 'Necesitas luz. Combina la linterna con una pila.'),
      onEnter: [{ type: 'dialogue', lines: [{ speaker: 'guide', text: T3("It's pitch dark out here! We'll need a working light to find the exit.", 'Il fait noir comme dans un four ! Il nous faut une lampe qui marche.', '¡Está oscurísimo! Necesitamos una luz que funcione.') }] }],
      objects: [
        { id: 'o_exit', icon: 'door', x: 50, y: 69, w: 17, label: T3('Exit', 'Sortie', 'Salida'), condition: { type: 'item', value: 'torch' }, lockedText: T3('Too dark to see the door mechanism.', 'Trop sombre pour voir le mécanisme.', 'Demasiado oscuro para ver el mecanismo.'), actions: [{ type: 'puzzle', puzzle: 'pz_pipes' }] },
        { id: 'o_back2', icon: '⬅️', arrow: true, x: 6, y: 60, w: 5, label: T3('Back', 'Retour', 'Atrás'), actions: [{ type: 'goto', scene: s1.id }] }
      ] });
    G.scenes.forEach((s, i) => { s.mapX = 120 + i * 230; s.mapY = 140 + (i % 2) * 90; });
    return G;
  }

  /* Game Wizard: builds a starter game from a setting, scene count and puzzle types */
  function wizardGame({ setting = 'castle', count = 3, types = ['combination', 'word', 'jigsaw'] }) {
    const G = blankGame(); const P = g.PUZZLES;
    const names = { castle: T3('The Castle Vault', 'Le coffre du château', 'La cámara del castillo'), library: T3('The Silent Library', 'La bibliothèque silencieuse', 'La biblioteca silenciosa'),
      lab: T3('Lab Lockdown', 'Labo verrouillé', 'Laboratorio cerrado'), spaceship: T3('Lost in Orbit', 'Perdus en orbite', 'Perdidos en órbita'), crypt: T3('The Haunted Crypt', 'La crypte hantée', 'La cripta embrujada'),
      tomb: T3("The Pharaoh's Riddle", 'L’énigme du pharaon', 'El acertijo del faraón'), classroom: T3('Detention Escape', 'Évasion de la retenue', 'Escape del castigo'), office: T3('Office Lockdown', 'Bureau bouclé', 'Oficina bloqueada'), forest: T3('The Whispering Woods', 'Les bois murmurants', 'El bosque susurrante') };
    G.title = names[setting] || G.title;
    G.intro = [{ speaker: 'guide', text: T3('Welcome, explorer! Solve every puzzle to find the way out.', 'Bienvenue, explorateur ! Résolvez chaque énigme pour trouver la sortie.', '¡Bienvenido, explorador! Resuelve cada acertijo para encontrar la salida.') }];
    const propFor = ['chest', 'safe', 'bookshelf', 'computer', 'statue', 'painting', 'crate', 'keypad', 'potion'];
    G.scenes = []; G.puzzles = [];
    const sids = Array.from({ length: count }, () => uid('scene'));
    for (let i = 0; i < count; i++) {
      const type = types[i % types.length] || 'combination', def = P.TYPES[type];
      const pid = uid('pz'), last = i === count - 1, nm = g.I18N.PUZZLE_NAMES[type];
      G.puzzles.push({ id: pid, type, title: { ...nm }, prompt: T3('Solve me to continue.', 'Résolvez-moi pour continuer.', 'Resuélveme para continuar.'), hint: T3('', '', ''), config: def.defaults(),
        onSolve: last ? [{ type: 'win' }] : [{ type: 'flag', flag: 'open_' + i }, { type: 'message', text: T3('Something unlocked!', 'Quelque chose s’est déverrouillé !', '¡Algo se desbloqueó!') }] });
      const prop = propFor[i % propFor.length], wall = g.ART.PROPS[prop].ground === 'wall';
      const objs = [{ id: uid('o'), icon: prop, ground: wall ? 'wall' : 'floor', x: 35, y: wall ? 40 : 92, w: 14, label: { ...g.ART.PROPS[prop].name }, actions: [{ type: 'puzzle', puzzle: pid }] }];
      if (!last) objs.push({ id: uid('o'), icon: 'door', x: 75, y: 69, w: 17, label: T3('Door', 'Porte', 'Puerta'), condition: { type: 'flag', value: 'open_' + i }, lockedText: T3('Locked.', 'Verrouillée.', 'Cerrada.'), actions: [{ type: 'goto', scene: sids[i + 1] }] });
      if (i > 0) objs.push({ id: uid('o'), icon: '⬅️', arrow: true, x: 5, y: 60, w: 5, label: T3('Back', 'Retour', 'Atrás'), actions: [{ type: 'goto', scene: sids[i - 1] }] });
      G.scenes.push({ id: sids[i], roomId: G.rooms[0].id, name: T3('Scene ' + (i + 1), 'Scène ' + (i + 1), 'Escena ' + (i + 1)), bg: { type: 'preset', value: setting }, objects: objs, onEnter: [], hint: T3('', '', ''), mapX: 120 + i * 220, mapY: 160 });
    }
    G.startScene = sids[0];
    return G;
  }
  g.SAMPLES = { uid, T3, blankGame, sampleGame, wizardGame };
})(window);
