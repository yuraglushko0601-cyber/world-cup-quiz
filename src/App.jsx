import { useState, useEffect, useCallback, useRef } from "react";
import { db } from "./firebase";
import { ref, onValue, set, get } from "firebase/database";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const ADMIN_NICK = "admin2026";
const API_TOKEN = "50990784dfe84d0d96089899dbe40329";
const MONO_JAR  = "https://send.monobank.ua/jar/2VQopvEzxW";
const WC2026_ID = 2000; // football-data.org competition id for WC 2026
const SCORING = { winner: 3, exact: 7, scorer: 5, yellow: 3 };

const GROUPS = {
  A: ["🇲🇽 Мексика","🇿🇦 Пд. Африка","🇰🇷 Корея","🇨🇿 Чехія"],
  B: ["🇨🇦 Канада","🇧🇦 Боснія і Герц.","🇶🇦 Катар","🇨🇭 Швейцарія"],
  C: ["🇧🇷 Бразилія","🇲🇦 Марокко","🇭🇹 Гаїті","🏴󠁧󠁢󠁳󠁣󠁴󠁿 Шотландія"],
  D: ["🇺🇸 США","🇵🇾 Парагвай","🇦🇺 Австралія","🇹🇷 Туреччина"],
  E: ["🇩🇪 Німеччина","🇨🇼 Кюрасао","🇨🇮 Кот-д'Івуар","🇪🇨 Еквадор"],
  F: ["🇳🇱 Нідерланди","🇯🇵 Японія","🇸🇪 Швеція","🇹🇳 Туніс"],
  G: ["🇧🇪 Бельгія","🇪🇬 Єгипет","🇮🇷 Іран","🇳🇿 Нова Зеландія"],
  H: ["🇪🇸 Іспанія","🇨🇻 Кабо-Верде","🇸🇦 Саудівська Аравія","🇺🇾 Уругвай"],
  I: ["🇫🇷 Франція","🇸🇳 Сенегал","🇮🇶 Ірак","🇳🇴 Норвегія"],
  J: ["🇦🇷 Аргентина","🇩🇿 Алжир","🇦🇹 Австрія","🇯🇴 Йорданія"],
  K: ["🇵🇹 Португалія","🇨🇩 ДР Конго","🇺🇿 Узбекистан","🇨🇴 Колумбія"],
  L: ["🏴󠁧󠁢󠁥󠁮󠁧󠁿 Англія","🇭🇷 Хорватія","🇬🇭 Гана","🇵🇦 Панама"],
};

// Build all group stage matches with ISO kickoff times for locking
function buildGroupMatches() {
  let id = 1;
  const matches = [];
  // [date ISO, time UTC+3 as offset hours] — WC 2026 kickoffs (approx, Kyiv time UTC+3)
  const groupSchedule = {
    A:[["2026-06-11","19:00"],["2026-06-11","22:00"],["2026-06-14","19:00"],["2026-06-14","22:00"],["2026-06-18","22:00"],["2026-06-18","22:00"]],
    B:[["2026-06-11","19:00"],["2026-06-12","02:00"],["2026-06-15","19:00"],["2026-06-15","22:00"],["2026-06-19","22:00"],["2026-06-19","22:00"]],
    C:[["2026-06-12","19:00"],["2026-06-12","22:00"],["2026-06-15","19:00"],["2026-06-16","02:00"],["2026-06-19","22:00"],["2026-06-20","02:00"]],
    D:[["2026-06-12","19:00"],["2026-06-13","02:00"],["2026-06-16","19:00"],["2026-06-16","22:00"],["2026-06-20","22:00"],["2026-06-20","22:00"]],
    E:[["2026-06-13","19:00"],["2026-06-13","22:00"],["2026-06-16","19:00"],["2026-06-17","02:00"],["2026-06-20","22:00"],["2026-06-21","02:00"]],
    F:[["2026-06-13","19:00"],["2026-06-14","02:00"],["2026-06-17","19:00"],["2026-06-17","22:00"],["2026-06-21","22:00"],["2026-06-21","22:00"]],
    G:[["2026-06-14","19:00"],["2026-06-14","22:00"],["2026-06-17","19:00"],["2026-06-18","02:00"],["2026-06-21","22:00"],["2026-06-22","02:00"]],
    H:[["2026-06-14","19:00"],["2026-06-15","02:00"],["2026-06-18","19:00"],["2026-06-18","22:00"],["2026-06-22","22:00"],["2026-06-22","22:00"]],
    I:[["2026-06-15","19:00"],["2026-06-15","22:00"],["2026-06-18","19:00"],["2026-06-19","02:00"],["2026-06-22","22:00"],["2026-06-23","02:00"]],
    J:[["2026-06-15","19:00"],["2026-06-16","02:00"],["2026-06-19","19:00"],["2026-06-19","22:00"],["2026-06-23","22:00"],["2026-06-23","22:00"]],
    K:[["2026-06-16","19:00"],["2026-06-16","22:00"],["2026-06-19","19:00"],["2026-06-20","02:00"],["2026-06-23","22:00"],["2026-06-24","02:00"]],
    L:[["2026-06-16","19:00"],["2026-06-17","02:00"],["2026-06-20","19:00"],["2026-06-20","22:00"],["2026-06-24","22:00"],["2026-06-24","22:00"]],
  };
  const monthMap = {"06":"черв","07":"лип"};
  Object.entries(GROUPS).forEach(([group, teams]) => {
    const pairs = [[0,1],[2,3],[0,2],[1,3],[0,3],[1,2]];
    const sched = groupSchedule[group];
    pairs.forEach(([a,b], i) => {
      const [iso, time] = sched[i];
      const [,mm,dd] = iso.split("-");
      const date = `${parseInt(dd)} ${monthMap[mm]}`;
      const kickoff = new Date(`${iso}T${time}:00+03:00`).toISOString();
      matches.push({ id: id++, stage: "Груповий етап", group, team1: teams[a], team2: teams[b], date, time, kickoff, status: "upcoming" });
    });
  });
  return matches;
}

const PLAYOFF_MATCHES = [
  { id: 73, stage: "1/8 фіналу", team1: "1A", team2: "2B", date: "28 черв", kickoff: "2026-06-28T18:00:00+03:00", status: "locked" },
  { id: 74, stage: "1/8 фіналу", team1: "1C", team2: "2D", date: "28 черв", kickoff: "2026-06-28T22:00:00+03:00", status: "locked" },
  { id: 75, stage: "1/8 фіналу", team1: "1E", team2: "2F", date: "29 черв", kickoff: "2026-06-29T18:00:00+03:00", status: "locked" },
  { id: 76, stage: "1/8 фіналу", team1: "1G", team2: "2H", date: "29 черв", kickoff: "2026-06-29T22:00:00+03:00", status: "locked" },
  { id: 77, stage: "1/8 фіналу", team1: "1B", team2: "2A", date: "30 черв", kickoff: "2026-06-30T18:00:00+03:00", status: "locked" },
  { id: 78, stage: "1/8 фіналу", team1: "1D", team2: "2C", date: "30 черв", kickoff: "2026-06-30T22:00:00+03:00", status: "locked" },
  { id: 79, stage: "1/8 фіналу", team1: "1F", team2: "2E", date: "1 лип",   kickoff: "2026-07-01T18:00:00+03:00", status: "locked" },
  { id: 80, stage: "1/8 фіналу", team1: "1H", team2: "2G", date: "1 лип",   kickoff: "2026-07-01T22:00:00+03:00", status: "locked" },
  { id: 81, stage: "1/8 фіналу", team1: "1I", team2: "2J", date: "2 лип",   kickoff: "2026-07-02T18:00:00+03:00", status: "locked" },
  { id: 82, stage: "1/8 фіналу", team1: "1K", team2: "2L", date: "2 лип",   kickoff: "2026-07-02T22:00:00+03:00", status: "locked" },
  { id: 83, stage: "1/8 фіналу", team1: "1J", team2: "2I", date: "3 лип",   kickoff: "2026-07-03T18:00:00+03:00", status: "locked" },
  { id: 84, stage: "1/8 фіналу", team1: "1L", team2: "2K", date: "3 лип",   kickoff: "2026-07-03T22:00:00+03:00", status: "locked" },
  { id: 85, stage: "Чвертьфінал", team1: "ЧФ1", team2: "ЧФ2", date: "4 лип",  kickoff: "2026-07-04T20:00:00+03:00", status: "locked" },
  { id: 86, stage: "Чвертьфінал", team1: "ЧФ3", team2: "ЧФ4", date: "5 лип",  kickoff: "2026-07-05T20:00:00+03:00", status: "locked" },
  { id: 87, stage: "Чвертьфінал", team1: "ЧФ5", team2: "ЧФ6", date: "6 лип",  kickoff: "2026-07-06T20:00:00+03:00", status: "locked" },
  { id: 88, stage: "Чвертьфінал", team1: "ЧФ7", team2: "ЧФ8", date: "7 лип",  kickoff: "2026-07-07T20:00:00+03:00", status: "locked" },
  { id: 89, stage: "Чвертьфінал", team1: "ЧФ9", team2: "ЧФ10", date: "8 лип", kickoff: "2026-07-08T20:00:00+03:00", status: "locked" },
  { id: 90, stage: "Чвертьфінал", team1: "ЧФ11", team2: "ЧФ12", date: "9 лип", kickoff: "2026-07-09T20:00:00+03:00", status: "locked" },
  { id: 91, stage: "Півфінал",    team1: "ПФ1", team2: "ПФ2", date: "14 лип", kickoff: "2026-07-14T22:00:00+03:00", status: "locked" },
  { id: 92, stage: "Півфінал",    team1: "ПФ3", team2: "ПФ4", date: "15 лип", kickoff: "2026-07-15T22:00:00+03:00", status: "locked" },
  { id: 93, stage: "Півфінал",    team1: "ПФ5", team2: "ПФ6", date: "16 лип", kickoff: "2026-07-16T22:00:00+03:00", status: "locked" },
  { id: 94, stage: "Матч за 3-є місце", team1: "МЗМ1", team2: "МЗМ2", date: "18 лип", kickoff: "2026-07-18T22:00:00+03:00", status: "locked" },
  { id: 95, stage: "Фінал", team1: "Фін1", team2: "Фін2", date: "19 лип", kickoff: "2026-07-19T22:00:00+03:00", status: "locked" },
];

const ALL_MATCHES = [...buildGroupMatches(), ...PLAYOFF_MATCHES];

// Returns true if predictions are locked (match kicked off)
function isMatchLocked(m) {
  if (m.status === "locked") return true;
  if (!m.kickoff) return false;
  return new Date() >= new Date(m.kickoff);
}

// ─── SQUADS (last name for display, full name for matching) ───────────────────
const SQUADS = {
  "🇲🇽 Мексика": ["Ochoa","Rangel","Acevedo","Sanchez J.","Montes","Alvarez E.","Vasquez","Reyes","Gallardo","Chavez","Lira","Alvarado","Rodriguez C.","Gutierrez","Orrantia","Antuna","Gimenez S.","Lozano","Martin"],
  "🇿🇦 Пд. Африка": ["Williams R.","Petersen","Mothwa","Coetzee","Modise","Hlatshwayo","Mobbie","Tau","Dolly","Mofokeng","Zwane","Mothiba","Foster","Mvala"],
  "🇰🇷 Корея": ["Kim S.","Jo H.","Song B.","Kim M.","Kim J.","Lee Y.","Hwang I.","Hwang H.","Son H.","Lee J.","Kwon C.","Cho G.","Oh H."],
  "🇨🇿 Чехія": ["Stanek","Kovar","Hornicek","Coufal","Holes","Hranac","Krejci","Jurasek","Soucek","Darida","Provod","Sadilek","Schick","Hlozek","Kuchta","Chory","Chytil"],
  "🇨🇦 Канада": ["St Clair","Crepeau","Goodman","Johnston","Cornelius","Laryea","Davies","Bombito","Eustaquio","Kone","Buchanan","Choiniere","Osorio","Millar","Shaffelburg","David J.","Larin","Oluwaseyi"],
  "🇧🇦 Боснія і Герц.": ["Vasilj","Zlomislic","Hadzikic","Kolasinac","Dedic","Katic","Muharemovic","Radeljic","Hadzikadunic","Hadziahmetovic","Sunjic","Basic","Burnic","Tahirovic","Demirovic","Dzeko","Tabakovic"],
  "🇶🇦 Катар": ["Barsham","Al Sheeb","Al Bakri","Khoukhi","Al Rawi","Hassan","Boudiaf","Ali","Madibo","Muntari","Al Moez","Almoez Ali","Afif"],
  "🇨🇭 Швейцарія": ["Sommer","Kobel","Mvogo","Widmer","Akanji","Elvedi","Rodriguez","Zakaria","Freuler","Xhaka","Shaqiri","Vargas","Embolo","Seferovic"],
  "🇧🇷 Бразилія": ["Alisson","Ederson","Weverton","Marquinhos","Bremer","Danilo","Alex Sandro","Gabriel M.","Militao","Casemiro","Fabinho","Paqueta","Bruno Guimaraes","Vinicius Jr","Neymar","Raphinha","Endrick","Martinelli","Matheus Cunha","Igor Thiago"],
  "🇲🇦 Марокко": ["Bono","Munir","Bounou","Hakimi","Aguerd","Mazraoui","Saiss","Amrabat","Ounahi","El Khannouss","Ziyech","En-Nesyri","Boufal","Sabiri","El Kaabi","Rahimi","Diaz B."],
  "🇭🇹 Гаїті": ["Placide","Pierre","Duverger","Duverne","Delcroix","Arcus","Lacroix D.","Paugain","Bellegarde","Herard","Charles","Nazon","Cantave"],
  "🏴󠁧󠁢󠁳󠁣󠁴󠁿 Шотландія": ["Gordon A.","Gunn","Kelly","Alexander","Hendry","McKenna","Tierney","Cooper","McTominay","McGregor","McGinn","Christie","Adams","Dykes","Shankland","Nisbet"],
  "🇺🇸 США": ["Turner M.","Brady","Freese","Dest","McKenzie","Ream","Long","Robinson","Adams T.","McKennie","Musah","Reyna","Weah","Pulisic","Balogun","Ferreira"],
  "🇵🇾 Парагвай": ["Silva A.","Fernandez G.","Ovelar","Alderete","Balbuena","Alonso","Espinoza","Gomez M.","Villasanti","Cubas","Sanchez A.","Almada","Enciso","Sanabria","Gimenez A.","Gonzalez R."],
  "🇦🇺 Австралія": ["Ryan","Izzo","Beach","Souttar","Burgess","Degenek","Behich","Geria","Irvine","Hrustic","Devlin","Metcalfe","Leckie","Mabil","Irankunda","Velupillay","Yengi"],
  "🇹🇷 Туреччина": ["Cakir","Bayindir","Gunok","Celik","Demiral","Ayhan","Kabak","Muldur","Baris","Calhanoglu","Yokuslu","Karaman","Akturkoglu","Under","Yazici","Yilmaz B."],
  "🇩🇪 Німеччина": ["Neuer","Baumann","Nuebel","Kimmich","Rudiger","Tah","Schlotterbeck","Raum","Anton","Goretzka","Musiala","Wirtz","Sane","Havertz","Undav","Beier","Nmecha","Gross"],
  "🇨🇼 Кюрасао": ["Room","Bodack","Doornbusch","Bazoer","Brenet","Obispo","Sambo","Floranus","Bacuna J.","Bacuna L.","Comenencia","Noslin","Hansen S.","Chong","Gorre","Locadia","Kuwas"],
  "🇨🇮 Кот-д'Івуар": ["Sangare O.","Zahi","Badra","Aurier","Konan","Boly","Deli","Fae","Kessie","Sangare I.","Pepe","Gradel","Haller","Cornet","Boga"],
  "🇪🇨 Еквадор": ["Galindez","Ramirez M.","Valle","Hincapie","Pacho","Estupinan","Torres F.","Porozo","Caicedo M.","Paez","Plata","Caicedo J.","Valencia E.","Rodriguez K.","Arevalo"],
  "🇳🇱 Нідерланди": ["Flekken","Verbruggen","Bijlow","Dumfries","De Ligt","Van Dijk","Timber","Blind","De Jong F.","Veerman","Gakpo","Depay","Bergwijn","Malen","Weghorst","Simons","Frimpong"],
  "🇯🇵 Японія": ["Gonda","Osako S.","Nakaya","Tanaka K.","Tomiyasu","Yoshida","Ito H.","Nagatomo","Endo W.","Morita","Kamada","Kubo","Minamino","Furuhashi","Ueda","Maeda"],
  "🇸🇪 Швеція": ["Olsen","Nordfeldt","Johnsson","Lustig","Lindelof","Danielson","Augustinsson","Ekdal","Olsson K.","Svensson","Forsberg","Claesson","Berg M.","Guidetti","Isak","Kulusevski"],
  "🇹🇳 Туніс": ["Dahmen","Ben Said","Mathlouthi","Meriah","Bronn","Talbi","Drager","Ben Hmida","Maaloul","Skhiri","Laidouni","Laidouni","Chaalali","Ben Slimane","Sliti","Msakni","Khazri"],
  "🇧🇪 Бельгія": ["Courtois","Lammens","Penders","Castagne","Debast","De Cuyper","Mechele","Theate","De Bruyne","Onana","Tielemans","Vanaken","Witsel","Raskin","Lukaku","Doku","De Ketelaere","Trossard","Saelemaekers","Lukebakio"],
  "🇪🇬 Єгипет": ["El Shenawy","Shobeir","Soliman","Abdelmonem","Hany","Ibrahim Y.","Abdelmaguid","Fattouh","Fathi","Attia","Ashour","Hassan M.","Adel","Salah M.","Marmoush","Trezeguet"],
  "🇮🇷 Іран": ["Beiranvand","Hosseini","Abedzadeh","Pouraliganji","Hajsafi","Mohammadi","Rezaeian","Kanaanizadegan","Ebrahimi","Ezatolahi","Jahanbakhsh","Taremi","Gholizadeh","Azmoun","Karimi A."],
  "🇳🇿 Нова Зеландія": ["Old","Sail","Oxley","Boxall","Eliot","McGarry","Doyle","Just","Cacace","Thomas R.","Garbett","Waine","Wood","Payne","Semenyo T."],
  "🇪🇸 Іспанія": ["Unai Simon","Raya","Sanchez R.","Carvajal","Le Normand","Navas","Alba","Laporte","Torres P.","Rodri","Pedri","Gavi","Busquets","Fabio M.","Yamal","Torres F.","Olmo","Asensio","Joselu","Morata"],
  "🇨🇻 Кабо-Верде": ["Vozinha","Rosa M.","Santos CJ","Stopira","Costa L.","Moreira S.","Lopes R.","Pires K.","Monteiro J.","Duarte L.","Semedo Y.","Pina K.","Cabral J.","Mendes R.","Da Costa N.","Rodrigues G.","Semedo W."],
  "🇸🇦 Саудівська Аравія": ["Al Owais","Al Rubaie","Al Buraikan","Al Ghannam","Sultan","Al Amri","Al Bulaihi","Al Khaibari","Kanno","Nasser","Al Dawsari","Al Shehri","Al Najei","Bahebri","Abuabah"],
  "🇺🇾 Уругвай": ["Rochet","Muslera","Campana","Araujo","Gimenez J.","Caceres","Olivera","Vina","Vecino","Torreira","Valverde","De Arrascaeta","Pellistri","Nunez D.","Suarez L.","Bentancur","Ugarte"],
  "🇫🇷 Франція": ["Maignan","Samba","Risser","Kounde","Saliba","Upamecano","Konate","Hernandez L.","Hernandez T.","Digne","Gusto","Lacroix","Kante","Tchouameni","Rabiot","Zaire-Emery","Kone M.","Mbappe","Dembele","Thuram","Barcola","Olise","Doue","Mateta","Cherki","Akliouche"],
  "🇸🇳 Сенегал": ["Mendy E.","Gomis","Coundoul","Koulibaly","Diatta K.","Niakhate","Jakobs","Seck","Diouf E.","Sarr M.","Gueye I.","Gueye P.","Sarr P.","Ciss","Camara L.","Diarra H.","Ndiaye B.","Mane","Sarr I.","Ndiaye I.","Jackson","Dieng","Diao"],
  "🇮🇶 Ірак": ["Doham","Hassan B.","Rashid","Abbas H.","Hamid","Kareem","Adnan","Mohammed A.","Ameen","Bashar","Ibrahim H.","Hussein A.","Saad","Yasin","Ali Adnan","Mohanad Ali"],
  "🇳🇴 Норвегія": ["Nyland","Orjan Nyland","Haaland","Odegaard","Haaland E.","Sorloth","Strand Larsen","Bobb","Nusa","Aursnes","Berge","Thorstvedt","Berg P.","Aasgaard","Heggem","Pedersen M.","Bjorkan","Ostigard","Ryerson","Wolfe"],
  "🇦🇷 Аргентина": ["Martinez E.","Rulli","Musso","Montiel","Tagliafico","Martinez L.","Romero","Otamendi","Molina","Balerdi","Medina","De Paul","Mac Allister","Fernandez E.","Paredes","Lo Celso","Palacios","Barco","Messi","Alvarez J.","Martinez L.","Gonzalez N.","Almada","Simeone G.","Paz N.","Lopez J."],
  "🇩🇿 Алжир": ["Benbot","Masstil","Zidane L.","Ait Nouri","Bensebaini","Mandi","Belaid","Belghali","Chergui","Tougai","Hadjam","Aouar","Bentaleb","Boudaoui","Chaibi","Maza","Zerrouki","Mahrez","Amoura","Gouiri","Benbouali","Ghedjemis"],
  "🇦🇹 Австрія": ["Pentz","Schlager A.","Wiegele","Alaba","Danso","Posch","Friedl","Lienhart","Prass","Svoboda","Baumgartner","Laimer","Sabitzer","Schlager X.","Grillitsch","Seiwald","Wanner","Wimmer","Arnautovic","Gregoritsch","Kalajdzic"],
  "🇯🇴 Йорданія": ["Sukar","Abu Zema","Awawdeh","Al-Rawabdeh","Hasan A.","Mhawi","Shehab","Bani Attiah","Abu Aisheh","Alnawas","Olwan","Bani Yaseen","Nasib","Al-Tawaha","Al-Naimat","Bani Yaseen Y.","Shbatat"],
  "🇵🇹 Португалія": ["Costa D.","Sa","Patricio","Cancelo","Semedo","Dias","Pepe","Guerreiro","Mendes N.","Moutinho","Carvalho","Silva B.","Vitinha","Fernandes B.","Joao Felix","Leao","Ronaldo","Ramos G.","Horta","Neto"],
  "🇨🇩 ДР Конго": ["Epolo","Fayulu","Mpasi","Batubinsika","Kalulu","Kapuadi","Kayembe J.","Masuaku","Mbemba","Wan-Bissaka","Cipenga","Elia","Kakuta","Kayembe E.","Mbuku","Mukau","Pickel","Sadiki","Bakambu","Banza","Mayele","Wissa","Bongonda"],
  "🇺🇿 Узбекистан": ["Nematov","Suyunov","Abdullayev","Jaloliddinov","Komilov","Khasanov","Yusupov","Shomurodov","Tursunov","Botirov","Masharipov","Otajonov","Djurayev","Alijonov","Islamov"],
  "🇨🇴 Колумбія": ["Vargas C.","Montero A.","Ospina","Sanchez D.","Lucumi","Mina Y.","Munoz D.","Arias S.","Mojica","Machado","Rios R.","Lerma","Rodriguez J.","Carrascal","Quintero","Arias J.","Diaz L.","Hernandez J.","Cordoba J.","Suarez L."],
  "🏴󠁧󠁢󠁥󠁮󠁧󠁿 Англія": ["Pickford","Henderson D.","Trafford","James R.","Stones","Konsa","Guehi","Quansah","Burn","Livramento","O'Reilly","Spence","Rice","Bellingham","Mainoo","Eze","Anderson E.","Rogers M.","Henderson J.","Kane","Toney","Watkins","Saka","Rashford","Gordon A.","Madueke"],
  "🇭🇷 Хорватія": ["Livakovic","Kotarski","Pandur","Gvardiol","Caleta-Car","Sutalo","Stanisic","Pongracic","Erlic","Vuskovic","Modric","Kovacic","Pasalic M.","Vlasic","Sucic L.","Baturina","Jakic","Sucic P.","Moro","Perisic","Kramaric","Budimir","Musa","Matanovic"],
  "🇬🇭 Гана": ["Ati-Zigi","Anang","Asare","Adjetey","Mensah G.","Mumin","Opoku","Seidu","Luckassen","Preprah","Rahman","Partey","Issahaku","Owusu","Sulemana","Boakye","Sibo","Ayew J.","Williams I.","Nuamah","Semenyo A.","Thomas-Asante"],
  "🇵🇦 Панама": ["Mosquera","Penedo","Blackburn","Murillo","Escobar","Davis C.","Arroyo","Andrade","Thomas A.","Fajardo","Rodriguez A.","Quintero A.","Godoy","Carrasquilla","Barcenas","Cox","Brown D."],
};

// Strip emoji prefix to get clean team name for squad lookup
function getSquad(teamName) {
  const clean = teamName.replace(/[\u{1F1E0}-\u{1F1FF}\u{1F3F4}\uFE0F\u200D\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0073}\u{E0063}\u{E0074}\u{E007F}]/gu, "").trim();
  // Try exact key match first, then partial
  const key = Object.keys(SQUADS).find(k => k === teamName) || Object.keys(SQUADS).find(k => k.includes(clean) || clean.includes(k.replace(/[\u{1F1E0}-\u{1F1FF}\u{1F3F4}\uFE0F\u200D\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0073}\u{E0063}\u{E0074}\u{E007F}]/gu, "").trim()));
  return SQUADS[key] || [];
}


// ─── SCORING ──────────────────────────────────────────────────────────────────
function calcPoints(pred, result) {
  if (!result || !pred || result.status === "cancelled" || result.status === "suspended") return 0;
  let pts = 0;
  const predW = pred.s1 > pred.s2 ? 1 : pred.s1 < pred.s2 ? 2 : 0;
  const resW  = result.s1 > result.s2 ? 1 : result.s1 < result.s2 ? 2 : 0;
  if (predW === resW) pts += SCORING.winner;
  if (Number(pred.s1) === result.s1 && Number(pred.s2) === result.s2) pts += SCORING.exact;
  if (pred.scorer && result.scorer && pred.scorer.trim().toLowerCase() === result.scorer.trim().toLowerCase()) pts += SCORING.scorer;
  if (pred.yellow && result.yellow && pred.yellow.trim().toLowerCase() === result.yellow.trim().toLowerCase()) pts += SCORING.yellow;
  return pts;
}

// ─── STORAGE ──────────────────────────────────────────────────────────────────
// localStorage only for session nick (per-device)
function loadLocal(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function saveLocal(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

// ─── PALETTE ─────────────────────────────────────────────────────────────────
const C = {
  bg:     "#07080f",
  surf:   "#0e1120",
  card:   "#141828",
  border: "#1e2640",
  accent: "#3b82f6",   // FIFA blue
  gold:   "#f59e0b",
  green:  "#22c55e",
  red:    "#ef4444",
  text:   "#e2e8f8",
  muted:  "#5a6688",
  dim:    "#8896bb",
};

const stageColor = (s) => ({
  "Груповий етап": C.accent,
  "1/8 фіналу":   "#8b5cf6",
  "Чвертьфінал":  C.gold,
  "Півфінал":     "#ec4899",
  "Матч за 3-є місце": C.green,
  "Фінал":        C.red,
}[s] || C.muted);

// ─── MINI-COMPONENTS ─────────────────────────────────────────────────────────
function Badge({ stage, group }) {
  const col = stageColor(stage);
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, letterSpacing: "0.8px", textTransform: "uppercase",
      background: col + "20", color: col, padding: "3px 8px", borderRadius: 20,
    }}>
      {stage}{group ? ` · Гр. ${group}` : ""}
    </span>
  );
}

function ScoreChip({ s1, s2, dim }) {
  return (
    <span style={{
      fontSize: 13, fontWeight: 800, color: dim ? C.muted : C.text,
      background: C.border, padding: "2px 10px", borderRadius: 8, letterSpacing: 1,
    }}>{s1}:{s2}</span>
  );
}

function Toast({ msg }) {
  return msg ? (
    <div style={{
      position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)",
      background: C.green, color: "#fff", fontWeight: 700, fontSize: 14,
      padding: "12px 28px", borderRadius: 40, zIndex: 9999,
      boxShadow: `0 4px 24px ${C.green}55`,
    }}>{msg}</div>
  ) : null;
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function App() {
  // ── persisted state
  const [players,     setPlayers]     = useState({});
  const [predictions, setPredictions] = useState({});
  const [results,     setResults]     = useState({});
  const [fbReady,     setFbReady]     = useState(false);

  // ── Firebase real-time listeners
  useEffect(() => {
    const unsubs = [];
    const listen = (path, setter) => {
      const r = ref(db, path);
      const unsub = onValue(r, snap => setter(snap.val() || {}));
      unsubs.push(unsub);
    };
    listen("players", setPlayers);
    listen("predictions", setPredictions);
    listen("results", setResults);
    // mark ready after first load
    get(ref(db, "players")).then(() => setFbReady(true));
    return () => unsubs.forEach(u => u());
  }, []);

  // ── Write helpers
  function fbSet(path, val) { set(ref(db, path), val); }

  // ── session state
  const [nick,         setNick]         = useState(() => loadLocal("wc_session_nick", ""));
  const [nickInput,    setNickInput]    = useState("");
  const [pinInput,     setPinInput]     = useState("");
  const [nickErr,      setNickErr]      = useState("");
  const [loginStep,    setLoginStep]    = useState("pick");
  const [pendingNick,  setPendingNick]  = useState("");
  const [tab,          setTab]          = useState("matches");
  const [groupTab,     setGroupTab]     = useState("A");
  const [toast,        setToast]        = useState("");
  const [draft,        setDraft]        = useState({});
  const [resDraft,     setResDraft]     = useState({});
  const [liveData,     setLiveData]     = useState({});   // { matchId: { s1, s2, status, scorer, minute } }
  const [lastFetch,    setLastFetch]    = useState(null);

  useEffect(() => saveLocal("wc_session_nick", nick), [nick]);

  // ── Live score fetching from football-data.org
  const fetchLive = useCallback(async () => {
    try {
      const res = await fetch(`https://api.football-data.org/v4/competitions/${WC2026_ID}/matches?status=IN_PLAY,PAUSED,FINISHED`, {
        headers: { "X-Auth-Token": API_TOKEN }
      });
      if (!res.ok) return;
      const data = await res.json();
      const map = {};
      (data.matches || []).forEach(m => {
        // Match by team names to our match list
        const home = m.homeTeam?.name || "";
        const away = m.awayTeam?.name || "";
        const found = ALL_MATCHES.find(am =>
          am.team1.includes(home.split(" ")[0]) || am.team2.includes(away.split(" ")[0]) ||
          home.includes(am.team1.replace(/\p{Emoji_Presentation}/gu,"").trim().split(" ")[0]) ||
          away.includes(am.team2.replace(/\p{Emoji_Presentation}/gu,"").trim().split(" ")[0])
        );
        if (found) {
          map[found.id] = {
            s1: m.score?.fullTime?.home ?? m.score?.regularTime?.home ?? "–",
            s2: m.score?.fullTime?.away ?? m.score?.regularTime?.away ?? "–",
            minute: m.minute,
            apiStatus: m.status, // IN_PLAY, PAUSED, FINISHED, TIMED etc.
          };
        }
      });
      setLiveData(map);
      setLastFetch(new Date());
    } catch (e) { /* silent fail */ }
  }, []);

  useEffect(() => {
    fetchLive();
    const t = setInterval(fetchLive, 60000);
    return () => clearInterval(t);
  }, [fetchLive]);

  const isAdmin = nick === ADMIN_NICK;

  // Show loading while Firebase connects
  if (!fbReady && nick) return (
    <div style={{ minHeight: "100vh", background: "#07080f", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ textAlign: "center", color: "#6b7a99" }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>⚽</div>
        <div style={{ fontSize: 14 }}>Підключення до бази даних...</div>
      </div>
    </div>
  );

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  }

  // ── registration / login with pin
  function startNewReg() {
    const n = nickInput.trim();
    if (!n) { setNickErr("Введи своє імʼя або нік"); return; }
    if (n.length < 2) { setNickErr("Мінімум 2 символи"); return; }
    // Admin: if already has a pin stored, go to login; otherwise set new pin
    if (n === ADMIN_NICK) {
      setPendingNick(n);
      setPinInput("");
      setNickErr("");
      setLoginStep(players[ADMIN_NICK]?.pin ? "pin-existing" : "pin-new");
      return;
    }
    if (players[n]) { setNickErr("Таке імʼя вже є — обери своє зі списку вище"); return; }
    setPendingNick(n);
    setPinInput("");
    setNickErr("");
    setLoginStep("pin-new");
  }

  function confirmNewPin() {
    if (!/^\d{4}$/.test(pinInput)) { setNickErr("Пін — рівно 4 цифри"); return; }
    setPlayers(p => ({ ...p, [pendingNick]: { joinedAt: Date.now(), pin: pinInput } }));
    setNick(pendingNick);
    setNickErr("");
    setLoginStep("pick");
  }

  function startExistingLogin(n) {
    if (n === ADMIN_NICK) { setPendingNick(n); setPinInput(""); setNickErr(""); setLoginStep("pin-existing"); return; }
    setPendingNick(n);
    setPinInput("");
    setNickErr("");
    setLoginStep("pin-existing");
  }

  function confirmExistingPin() {
    const stored = pendingNick === ADMIN_NICK ? ADMIN_NICK : players[pendingNick]?.pin;
    const correct = pendingNick === ADMIN_NICK ? pinInput === ADMIN_NICK.slice(-4) : pinInput === stored;
    if (!correct) { setNickErr("Невірний пін 🙅"); return; }
    setNick(pendingNick);
    setNickErr("");
    setLoginStep("pick");
  }

  function handleLogout() {
    saveLocal("wc_session_nick", "");
    setNick("");
    setLoginStep("pick");
    setNickInput("");
    setPinInput("");
    setNickErr("");
  }

  // ── prediction helpers
  function getPredField(matchId, field) {
    return draft[matchId]?.[field] ?? predictions[nick]?.[matchId]?.[field] ?? "";
  }
  function setDraftField(matchId, field, val) {
    setDraft(d => ({ ...d, [matchId]: { ...d[matchId], [field]: val } }));
  }
  function savePred(matchId) {
    const d = draft[matchId];
    if (!d || d.s1 === "" || d.s1 === undefined || d.s2 === "" || d.s2 === undefined) {
      showToast("Введи рахунок!"); return;
    }
    fbSet(`predictions/${nick}/${matchId}`, { s1: Number(d.s1), s2: Number(d.s2), scorer: d.scorer || "", yellow: d.yellow || "" });
    setDraft(d => { const nd = { ...d }; delete nd[matchId]; return nd; });
    showToast("✓ Прогноз збережено");
  }
  function saveResult(matchId) {
    const d = resDraft[matchId];
    if (!d || d.s1 === "" || d.s2 === "" || d.s1 === undefined || d.s2 === undefined) {
      showToast("Введи результат!"); return;
    }
    fbSet(`results/${matchId}`, { s1: Number(d.s1), s2: Number(d.s2), scorer: d.scorer || "", yellow: d.yellow || "" });
    showToast("✓ Результат збережено");
  }
  function unlockMatch(matchId) {
    // admin unlocks a playoff match
  }

  // ── leaderboard
  const allNicks = Object.keys(players).filter(n => n !== ADMIN_NICK);
  const leaderboard = allNicks.map(p => {
    let pts = 0, correct = 0, exact = 0;
    ALL_MATCHES.forEach(m => {
      const res = results[m.id];
      const pred = predictions[p]?.[m.id];
      if (res && pred) {
        const earned = calcPoints(pred, res);
        pts += earned;
        if (earned >= SCORING.winner) correct++;
        if (earned >= SCORING.winner + SCORING.exact) exact++;
      }
    });
    return { name: p, pts, correct, exact };
  }).sort((a, b) => b.pts - a.pts);

  // ── grouped matches
  const groupMatches = ALL_MATCHES.filter(m => m.stage === "Груповий етап" && m.group === groupTab);
  const stageMatches = (stage) => ALL_MATCHES.filter(m => m.stage === stage);

  // ─── LOGIN SCREEN ──────────────────────────────────────────────────────────
  if (!nick) {
    const existingPlayers = Object.keys(players).filter(n => n !== ADMIN_NICK);

    const cardStyle = {
      width: "100%", maxWidth: 400,
      background: C.card, border: `1px solid ${C.border}`,
      borderRadius: 24, padding: 32, textAlign: "center",
    };
    const inputStyle = {
      width: "100%", padding: "13px 16px", borderRadius: 12, fontSize: 16,
      border: `1.5px solid ${nickErr ? C.red : C.border}`, background: C.surf,
      color: C.text, outline: "none", boxSizing: "border-box", marginBottom: 8,
    };
    const btnPrimary = {
      width: "100%", padding: "13px", borderRadius: 12, border: "none",
      background: `linear-gradient(135deg, ${C.accent}, #2563eb)`,
      color: "#fff", fontWeight: 800, fontSize: 16, cursor: "pointer", marginBottom: 10,
    };
    const btnBack = {
      background: "transparent", border: "none", color: C.muted,
      fontSize: 13, cursor: "pointer", padding: "4px 0", marginBottom: 16,
    };

    const PinDots = ({ value }) => (
      <div style={{ display: "flex", justifyContent: "center", gap: 12, margin: "16px 0" }}>
        {[0,1,2,3].map(i => (
          <div key={i} style={{
            width: 16, height: 16, borderRadius: "50%",
            background: i < value.length ? C.accent : C.border,
            transition: "background .15s",
          }} />
        ))}
      </div>
    );

    const PinPad = ({ onDigit, onDelete }) => (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 16 }}>
        {[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map((d, i) => (
          <button key={i} onClick={() => d === "⌫" ? onDelete() : d !== "" ? onDigit(String(d)) : null}
            style={{
              padding: "16px 0", borderRadius: 12, border: `1px solid ${C.border}`,
              background: d === "⌫" ? C.border : C.surf,
              color: C.text, fontSize: 20, fontWeight: 700, cursor: d === "" ? "default" : "pointer",
              opacity: d === "" ? 0 : 1,
            }}>{d}</button>
        ))}
      </div>
    );

    // ── Step: enter pin for existing player
    if (loginStep === "pin-existing") return (
      <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Inter', system-ui, sans-serif" }}>
        <div style={cardStyle}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🔒</div>
          <h2 style={{ fontSize: 20, fontWeight: 900, margin: "0 0 4px" }}>Вхід</h2>
          <div style={{ color: C.muted, fontSize: 14, marginBottom: 4 }}>Привіт, <b style={{ color: C.accent }}>{pendingNick}</b>!</div>
          <div style={{ color: C.dim, fontSize: 13, marginBottom: 4 }}>Введи свій 4-значний пін</div>
          <PinDots value={pinInput} />
          {nickErr && <div style={{ color: C.red, fontSize: 13, marginBottom: 8 }}>{nickErr}</div>}
          <PinPad
            onDigit={d => { if (pinInput.length < 4) { const np = pinInput + d; setPinInput(np); setNickErr(""); if (np.length === 4) { setTimeout(() => { const stored = pendingNick === ADMIN_NICK ? String(ADMIN_NICK).slice(-4) : players[pendingNick]?.pin; if (np === stored) { setNick(pendingNick); setLoginStep("pick"); } else { setNickErr("Невірний пін 🙅"); setPinInput(""); } }, 120); } } }}
            onDelete={() => { setPinInput(p => p.slice(0,-1)); setNickErr(""); }}
          />
          <button style={btnBack} onClick={() => { setLoginStep("pick"); setNickErr(""); setPinInput(""); }}>← Назад</button>
        </div>
      </div>
    );

    // ── Step: set new pin
    if (loginStep === "pin-new") return (
      <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Inter', system-ui, sans-serif" }}>
        <div style={cardStyle}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🔑</div>
          <h2 style={{ fontSize: 20, fontWeight: 900, margin: "0 0 4px" }}>Придумай пін</h2>
          <div style={{ color: C.muted, fontSize: 14, marginBottom: 4 }}>Гравець: <b style={{ color: C.accent }}>{pendingNick}</b></div>
          <div style={{ color: C.dim, fontSize: 13, marginBottom: 4 }}>4 цифри — тільки для тебе. Запамʼятай!</div>
          <PinDots value={pinInput} />
          {nickErr && <div style={{ color: C.red, fontSize: 13, marginBottom: 8 }}>{nickErr}</div>}
          <PinPad
            onDigit={d => { if (pinInput.length < 4) { const np = pinInput + d; setPinInput(np); setNickErr(""); if (np.length === 4) { setTimeout(() => { fbSet(`players/${pendingNick}`, { joinedAt: Date.now(), pin: np }); setNick(pendingNick); setLoginStep("pick"); }, 120); } } }}
            onDelete={() => { setPinInput(p => p.slice(0,-1)); setNickErr(""); }}
          />
          <button style={btnBack} onClick={() => { setLoginStep("pick"); setNickErr(""); setPinInput(""); }}>← Назад</button>
        </div>
      </div>
    );

    // ── Step: pick screen (default)
    return (
      <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Inter', system-ui, sans-serif" }}>
        <div style={cardStyle}>
          <div style={{ fontSize: 52, marginBottom: 6 }}>⚽</div>
          <h1 style={{
            fontSize: 22, fontWeight: 900, margin: "0 0 4px",
            background: `linear-gradient(90deg, ${C.accent}, #60a5fa)`,
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>World Cup 2026</h1>
          <div style={{ color: C.muted, fontSize: 13, marginBottom: 28 }}>Квіз прогнозів для друзів</div>

          {existingPlayers.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 12, color: C.dim, fontWeight: 600, letterSpacing: "0.5px", textTransform: "uppercase", textAlign: "left", marginBottom: 10 }}>
                Вже граєш? Обери своє імʼя:
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-start" }}>
                {existingPlayers.map(n => (
                  <button key={n} onClick={() => startExistingLogin(n)} style={{
                    padding: "8px 16px", borderRadius: 20, fontSize: 14, fontWeight: 600,
                    cursor: "pointer", border: `1.5px solid ${C.border}`,
                    background: C.surf, color: C.text,
                  }}>👤 {n}</button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "20px 0 16px" }}>
                <div style={{ flex: 1, height: 1, background: C.border }} />
                <span style={{ fontSize: 12, color: C.muted }}>або зареєструйся вперше</span>
                <div style={{ flex: 1, height: 1, background: C.border }} />
              </div>
            </div>
          )}

          <div style={{ textAlign: "left", marginBottom: 6 }}>
            <label style={{ fontSize: 12, color: C.dim, fontWeight: 600, letterSpacing: "0.5px", textTransform: "uppercase" }}>
              {existingPlayers.length === 0 ? "Твоє імʼя або нік" : "Нове імʼя / нік"}
            </label>
          </div>
          <input style={inputStyle}
            placeholder="Наприклад: Василь або Petryk99"
            value={nickInput}
            onChange={e => { setNickInput(e.target.value); setNickErr(""); }}
            onKeyDown={e => e.key === "Enter" && startNewReg()}
            autoFocus={existingPlayers.length === 0}
          />
          {nickErr && <div style={{ color: C.red, fontSize: 13, marginBottom: 8 }}>{nickErr}</div>}
          <button onClick={startNewReg} style={btnPrimary}>Зареєструватись →</button>

          <div style={{ background: C.surf, borderRadius: 12, padding: "12px 16px", fontSize: 12, color: C.dim, textAlign: "left", lineHeight: 1.8 }}>
            🔒 При реєстрації ти придумаєш 4-значний пін. Без нього ніхто інший не зможе зайти за тебе.<br/>
            <span style={{ color: C.muted }}>Учасників: <b style={{ color: C.text }}>{existingPlayers.length}</b></span>
          </div>

          {/* Monobank jar */}
          <a href={MONO_JAR} target="_blank" rel="noopener noreferrer" style={{
            display: "flex", alignItems: "center", gap: 10, marginTop: 14,
            background: "#1a1a2e", border: "1px solid #2a2a4a",
            borderRadius: 12, padding: "12px 16px", textDecoration: "none",
          }}>
            <span style={{ fontSize: 24 }}>🏦</span>
            <div style={{ flex: 1, textAlign: "left" }}>
              <div style={{ color: C.text, fontWeight: 700, fontSize: 13 }}>Підтримати призовий фонд</div>
              <div style={{ color: C.muted, fontSize: 11 }}>Добровільний внесок · Monobank Jar</div>
            </div>
            <span style={{ color: C.accent, fontSize: 18 }}>→</span>
          </a>
        </div>
      </div>
    );
  }

  // ─── MAIN UI ───────────────────────────────────────────────────────────────
  const tabs = isAdmin
    ? [["matches","⚽","Матчі"],["leaderboard","🏆","Рейтинг"],["admin","⚙️","Адмін"],["rules","📋","Правила"]]
    : [["matches","⚽","Матчі"],["leaderboard","🏆","Рейтинг"],["rules","📋","Правила"]];

  return (
    <div style={{ fontFamily: "'Inter', system-ui, sans-serif", background: C.bg, minHeight: "100vh", color: C.text }}>
      <Toast msg={toast} />

      {/* HEADER */}
      <div style={{
        background: C.surf, borderBottom: `1px solid ${C.border}`,
        padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 22 }}>⚽</span>
          <div>
            <div style={{ fontWeight: 900, fontSize: 15, letterSpacing: "-0.3px" }}>WC 2026</div>
            <div style={{ fontSize: 11, color: C.muted }}>Привіт, <span style={{ color: isAdmin ? C.gold : C.accent }}>{nick}{isAdmin ? " 👑" : ""}</span></div>
          </div>
        </div>
        <button onClick={handleLogout} style={{
          background: "transparent", border: `1px solid ${C.border}`,
          color: C.muted, fontSize: 12, padding: "6px 12px", borderRadius: 8, cursor: "pointer",
        }}>Вийти</button>
      </div>

      {/* Live indicator */}
      {lastFetch && (
        <div style={{ background: "#0a1a0a", borderBottom: `1px solid ${C.green}33`, padding: "4px 16px", display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.green, display: "inline-block" }} />
          <span style={{ fontSize: 11, color: C.green }}>Live-рахунок · оновлено {lastFetch.toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      )}

      {/* TABS */}
      <div style={{
        display: "flex", background: C.surf, borderBottom: `1px solid ${C.border}`,
        position: "sticky", top: 53, zIndex: 99,
      }}>
        {tabs.map(([id, icon, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            flex: 1, padding: "12px 4px", border: "none", background: "transparent",
            color: tab === id ? C.accent : C.muted,
            borderBottom: `2px solid ${tab === id ? C.accent : "transparent"}`,
            fontWeight: tab === id ? 700 : 500, fontSize: 12, cursor: "pointer",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
          }}>
            <span style={{ fontSize: 18 }}>{icon}</span>
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "16px 12px 80px" }}>

        {/* ══ MATCHES TAB ══ */}
        {tab === "matches" && (
          <div>
            {/* Group selector */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 8 }}>
                Груповий етап
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {Object.keys(GROUPS).map(g => (
                  <button key={g} onClick={() => { setGroupTab(g); }} style={{
                    padding: "6px 14px", borderRadius: 8, fontSize: 13, fontWeight: 700,
                    cursor: "pointer", border: `1.5px solid ${groupTab === g ? C.accent : C.border}`,
                    background: groupTab === g ? C.accent + "22" : "transparent",
                    color: groupTab === g ? C.accent : C.dim,
                  }}>Гр. {g}</button>
                ))}
              </div>
            </div>

            {/* Group matches */}
            {groupMatches.map(m => <MatchCard key={m.id} m={m} nick={nick} predictions={predictions} results={results} liveData={liveData} getPredField={getPredField} setDraftField={setDraftField} savePred={savePred} draft={draft} />)}

            {/* Playoff sections */}
            {["1/8 фіналу","Чвертьфінал","Півфінал","Матч за 3-є місце","Фінал"].map(stage => {
              const ms = stageMatches(stage);
              if (!ms.length) return null;
              return (
                <div key={stage} style={{ marginTop: 24 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                    <div style={{ height: 2, flex: 1, background: stageColor(stage) + "40" }} />
                    <span style={{ fontSize: 12, fontWeight: 700, color: stageColor(stage), textTransform: "uppercase", letterSpacing: "0.6px" }}>{stage}</span>
                    <div style={{ height: 2, flex: 1, background: stageColor(stage) + "40" }} />
                  </div>
                  {ms.map(m => <MatchCard key={m.id} m={m} nick={nick} predictions={predictions} results={results} liveData={liveData} getPredField={getPredField} setDraftField={setDraftField} savePred={savePred} draft={draft} />)}
                </div>
              );
            })}
          </div>
        )}

        {/* ══ LEADERBOARD TAB ══ */}
        {tab === "leaderboard" && (
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>🏆 Таблиця лідерів</div>
            <div style={{ color: C.muted, fontSize: 13, marginBottom: 20 }}>{allNicks.length} учасників</div>

            {leaderboard.length === 0 && (
              <div style={{ color: C.muted, textAlign: "center", padding: "40px 0", fontSize: 15 }}>
                Поки немає учасників.<br/>Поділись посиланням з друзями!
              </div>
            )}

            {leaderboard.map((p, i) => {
              const medals = ["🥇","🥈","🥉"];
              const isMe = p.name === nick;
              return (
                <div key={p.name} style={{
                  display: "flex", alignItems: "center", gap: 12,
                  padding: "14px 16px", borderRadius: 14, marginBottom: 8,
                  background: isMe ? C.accent + "18" : i < 3 ? C.card : C.surf,
                  border: `1px solid ${isMe ? C.accent + "55" : C.border}`,
                }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: "50%",
                    background: i < 3 ? [C.gold, "#94a3b8", "#cd7c3e"][i] : C.border,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 900, fontSize: i < 3 ? 18 : 13,
                    color: i < 3 ? "#000" : C.muted, flexShrink: 0,
                  }}>{i < 3 ? medals[i] : i + 1}</div>

                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>
                      {p.name} {isMe && <span style={{ fontSize: 11, color: C.accent, fontWeight: 600 }}>(ти)</span>}
                    </div>
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                      {p.correct} влучних · {p.exact} точних рахунків
                    </div>
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: i === 0 ? C.gold : C.text }}>{p.pts}</div>
                    <div style={{ fontSize: 10, color: C.muted }}>балів</div>
                  </div>
                </div>
              );
            })}

            {/* My predictions summary */}
            {nick && !isAdmin && (
              <div style={{ marginTop: 24, background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 16 }}>
                <div style={{ fontWeight: 700, marginBottom: 12 }}>📊 Мої прогнози</div>
                {ALL_MATCHES.filter(m => results[m.id] && predictions[nick]?.[m.id]).map(m => {
                  const pred = predictions[nick][m.id];
                  const res  = results[m.id];
                  const pts  = calcPoints(pred, res);
                  return (
                    <div key={m.id} style={{
                      display: "flex", alignItems: "center", gap: 8, padding: "8px 0",
                      borderBottom: `1px solid ${C.border}`, fontSize: 13,
                    }}>
                      <Badge stage={m.stage} group={m.group} />
                      <span style={{ flex: 1, color: C.dim, fontSize: 12 }}>{m.team1.slice(0,14)} – {m.team2.slice(0,14)}</span>
                      <ScoreChip s1={pred.s1} s2={pred.s2} dim />
                      <span style={{ color: C.muted, fontSize: 11 }}>→</span>
                      <ScoreChip s1={res.s1} s2={res.s2} />
                      <span style={{
                        minWidth: 36, textAlign: "right", fontWeight: 800,
                        color: pts >= SCORING.winner + SCORING.exact ? C.gold : pts >= SCORING.winner ? C.green : C.red,
                      }}>+{pts}</span>
                    </div>
                  );
                })}
                {ALL_MATCHES.filter(m => results[m.id] && predictions[nick]?.[m.id]).length === 0 && (
                  <div style={{ color: C.muted, fontSize: 13 }}>Ще немає результатів для твоїх прогнозів.</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ══ ADMIN TAB ══ */}
        {tab === "admin" && isAdmin && (
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4 }}>⚙️ Адмін-панель</div>
            <div style={{ color: C.muted, fontSize: 13, marginBottom: 4 }}>
              Нік адміна: <code style={{ color: C.gold, background: C.border, padding: "2px 6px", borderRadius: 4 }}>{ADMIN_NICK}</code>
            </div>
            <div style={{ color: C.muted, fontSize: 13, marginBottom: 20 }}>
              Учасників: <b style={{ color: C.text }}>{allNicks.length}</b> · Результатів введено: <b style={{ color: C.text }}>{Object.keys(results).length}</b>
            </div>

            {/* Players list */}
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 16, marginBottom: 20 }}>
              <div style={{ fontWeight: 700, marginBottom: 10 }}>👥 Учасники</div>
              {allNicks.length === 0
                ? <div style={{ color: C.muted, fontSize: 13 }}>Поки нікого немає</div>
                : allNicks.map(n => (
                  <div key={n} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.border}`, fontSize: 14 }}>
                    <span>👤 {n}</span>
                    <span style={{ color: C.muted, fontSize: 12 }}>
                      {Object.keys(predictions[n] || {}).length} прогнозів
                    </span>
                  </div>
                ))
              }
            </div>

            {/* Enter results */}
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 12 }}>📝 Ввести результати</div>
            <div style={{ fontSize: 13, color: C.muted, marginBottom: 12 }}>
              Введи результат після завершення матчу — бали нарахуються автоматично.
            </div>

            {ALL_MATCHES.filter(m => m.status === "upcoming").map(m => {
              const res = results[m.id];
              return (
                <div key={m.id} style={{
                  background: C.card, border: `1px solid ${res ? C.green + "55" : C.border}`,
                  borderRadius: 14, padding: 16, marginBottom: 10,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                    <Badge stage={m.stage} group={m.group} />
                    <span style={{ fontSize: 11, color: C.muted }}>📅 {m.date}</span>
                    {res && <span style={{ fontSize: 11, color: res?.status === "cancelled" ? C.red : res?.status === "suspended" ? C.gold : C.green, marginLeft: "auto" }}>{res.status === "cancelled" ? "❌ Скасовано" : res.status === "suspended" ? "⏸️ Зупинено" : `✓ ${res.s1}:${res.s2}${res.scorer ? ` · ⚽ ${res.scorer}` : ""}`}</span>}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
                    {m.team1} <span style={{ color: C.muted, fontWeight: 400 }}>vs</span> {m.team2}
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <input type="number" min="0" placeholder="Г1" value={resDraft[m.id]?.s1 ?? ""}
                      onChange={e => setResDraft(d => ({ ...d, [m.id]: { ...d[m.id], s1: e.target.value } }))}
                      style={{ width: 52, height: 40, borderRadius: 8, border: `1px solid ${C.border}`, background: C.surf, color: C.text, fontSize: 18, fontWeight: 800, textAlign: "center", outline: "none" }}
                    />
                    <span style={{ color: C.muted, fontWeight: 900 }}>:</span>
                    <input type="number" min="0" placeholder="Г2" value={resDraft[m.id]?.s2 ?? ""}
                      onChange={e => setResDraft(d => ({ ...d, [m.id]: { ...d[m.id], s2: e.target.value } }))}
                      style={{ width: 52, height: 40, borderRadius: 8, border: `1px solid ${C.border}`, background: C.surf, color: C.text, fontSize: 18, fontWeight: 800, textAlign: "center", outline: "none" }}
                    />
                    <input type="text" placeholder="⚽ Перший бомбардир (необов.)" value={resDraft[m.id]?.scorer ?? ""}
                      onChange={e => setResDraft(d => ({ ...d, [m.id]: { ...d[m.id], scorer: e.target.value } }))}
                      style={{ flex: 1, minWidth: 140, height: 40, padding: "0 12px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.surf, color: C.text, fontSize: 13, outline: "none" }}
                    />
                    <input type="text" placeholder="🟨 Перша жовта" value={resDraft[m.id]?.yellow ?? ""}
                      onChange={e => setResDraft(d => ({ ...d, [m.id]: { ...d[m.id], yellow: e.target.value } }))}
                      style={{ flex: 1, minWidth: 120, height: 40, padding: "0 12px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.surf, color: C.text, fontSize: 13, outline: "none" }}
                    />
                    <button onClick={() => saveResult(m.id)} style={{
                      padding: "10px 16px", borderRadius: 8, border: "none",
                      background: C.accent, color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer",
                    }}>{res && !res.status ? "Оновити" : "Зберегти"}</button>
                    <button onClick={() => fbSet(`results/${m.id}`, { s1: 0, s2: 0, scorer: "", status: "cancelled" })} style={{
                      padding: "10px 12px", borderRadius: 8, border: `1px solid ${C.red}44`,
                      background: "transparent", color: C.red, fontWeight: 700, fontSize: 12, cursor: "pointer",
                    }}>❌ Скасовано</button>
                    <button onClick={() => fbSet(`results/${m.id}`, { s1: 0, s2: 0, scorer: "", status: "suspended" })} style={{
                      padding: "10px 12px", borderRadius: 8, border: `1px solid ${C.gold}44`,
                      background: "transparent", color: C.gold, fontWeight: 700, fontSize: 12, cursor: "pointer",
                    }}>⏸️ Зупинено</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ══ RULES TAB ══ */}
        {tab === "rules" && (
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 16 }}>📋 Правила квізу</div>

            {[
              { icon: "⚽", title: "Правильний переможець", pts: `+${SCORING.winner} бали`, desc: "Вгадай, яка команда переможе, або що буде нічия." },
              { icon: "🎯", title: "Точний рахунок", pts: `+${SCORING.exact} балів`, desc: "Вгадай точний рахунок. Нараховується додатково до балів за переможця." },
              { icon: "⭐", title: "Перший бомбардир", pts: `+${SCORING.scorer} балів`, desc: "Вгадай прізвище гравця, який забʼє перший гол у матчі." },
              { icon: "🟨", title: "Перша жовта картка", pts: `+${SCORING.yellow} бали`, desc: "Вгадай гравця, який отримає першу жовту картку в матчі." },
              { icon: "🔒", title: "Дедлайн — старт матчу", pts: "Авто-блокування", desc: "Прогнози автоматично закриваються рівно в момент початку матчу." },
              { icon: "📈", title: "Плей-офф", pts: "Більше матчів!", desc: "Після групового етапу — 1/8, чвертьфінали, півфінали та фінал." },
            ].map(r => (
              <div key={r.title} style={{
                display: "flex", gap: 14, padding: "16px 0",
                borderBottom: `1px solid ${C.border}`,
              }}>
                <div style={{ fontSize: 28, width: 36, textAlign: "center", flexShrink: 0 }}>{r.icon}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{r.title}</div>
                  <div style={{ color: C.accent, fontWeight: 800, fontSize: 13, margin: "3px 0" }}>{r.pts}</div>
                  <div style={{ color: C.dim, fontSize: 13, lineHeight: 1.5 }}>{r.desc}</div>
                </div>
              </div>
            ))}

            <div style={{ marginTop: 20, background: C.accent + "15", border: `1px solid ${C.accent}40`, borderRadius: 14, padding: 16 }}>
              <div style={{ fontWeight: 700, color: C.accent, marginBottom: 6 }}>💡 Максимум за матч</div>
              <div style={{ fontSize: 14, color: C.text, lineHeight: 1.7 }}>
                Точний рахунок <b>+</b> переможець <b>+</b> бомбардир <b>+</b> жовта картка = <b style={{ color: C.gold, fontSize: 17 }}>{SCORING.winner + SCORING.exact + SCORING.scorer + SCORING.yellow} балів</b>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── MATCH CARD ───────────────────────────────────────────────────────────────
function MatchCard({ m, nick, predictions, results, liveData, getPredField, setDraftField, savePred, draft }) {
  const res        = results[m.id];
  const live       = liveData?.[m.id];
  const pred       = predictions[nick]?.[m.id];
  const pts        = res && pred ? calcPoints(pred, res) : null;
  const isCancelled  = res?.status === "cancelled";
  const isSuspended  = res?.status === "suspended";
  const isSpecial    = isCancelled || isSuspended;
  const locked       = isMatchLocked(m);

  const squad1 = getSquad(m.team1);
  const squad2 = getSquad(m.team2);
  const scorerValue = getPredField(m.id, "scorer");
  const yellowValue = getPredField(m.id, "yellow");

  // Live status label
  const liveLabel = live ? (
    live.apiStatus === "IN_PLAY"  ? { text: `🔴 LIVE ${live.minute ? live.minute+"'" : ""}`, col: "#ef4444" } :
    live.apiStatus === "PAUSED"   ? { text: "⏸ Перерва", col: "#f59e0b" } :
    live.apiStatus === "FINISHED" ? { text: "✅ Завершено", col: "#22c55e" } : null
  ) : null;

  return (
    <div style={{
      background: C.card,
      border: `1px solid ${res ? (isSpecial ? C.gold+"66" : C.green+"44") : live?.apiStatus === "IN_PLAY" ? "#ef444466" : C.border}`,
      borderRadius: 14, padding: 14, marginBottom: 10,
      opacity: m.status === "locked" ? 0.5 : 1,
    }}>
      {/* Top row */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
        <Badge stage={m.stage} group={m.group} />
        {liveLabel && <span style={{ fontSize: 11, fontWeight: 700, color: liveLabel.col, background: liveLabel.col+"22", padding: "2px 8px", borderRadius: 20 }}>{liveLabel.text}</span>}
        <span style={{ fontSize: 11, color: C.muted, marginLeft: "auto" }}>📅 {m.date}{m.time ? ` · ${m.time}` : ""}</span>
      </div>

      {/* Teams + live score */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <div style={{ flex: 1, fontWeight: 700, fontSize: 15 }}>{m.team1}</div>
        {live && live.s1 !== "–" ? (
          <div style={{ fontWeight: 900, fontSize: 22, color: live.apiStatus === "IN_PLAY" ? "#ef4444" : C.text, minWidth: 60, textAlign: "center" }}>
            {live.s1} : {live.s2}
          </div>
        ) : (
          <div style={{ color: C.muted, fontSize: 12, fontWeight: 600 }}>vs</div>
        )}
        <div style={{ flex: 1, fontWeight: 700, fontSize: 15, textAlign: "right" }}>{m.team2}</div>
      </div>

      {/* Locked (playoff TBD) */}
      {m.status === "locked" && (
        <div style={{ fontSize: 12, color: C.muted, textAlign: "center" }}>🔒 Команди визначаться пізніше</div>
      )}

      {/* Cancelled / Suspended */}
      {m.status === "upcoming" && isSpecial && (
        <div style={{ textAlign: "center", padding: "10px 12px", borderRadius: 10, background: C.gold+"18", border: `1px solid ${C.gold}44` }}>
          <div style={{ fontSize: 18 }}>{isCancelled ? "❌" : "⏸️"}</div>
          <div style={{ fontWeight: 700, color: C.gold, fontSize: 14, marginTop: 4 }}>
            {isCancelled ? "Матч скасовано" : "Матч зупинено"}
          </div>
          <div style={{ color: C.muted, fontSize: 12, marginTop: 3 }}>Бали за цей матч не нараховуються</div>
        </div>
      )}

      {/* Result known (finished, admin entered) */}
      {m.status === "upcoming" && res && !isSpecial && (
        <div>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 11, color: C.muted }}>Фінальний рахунок:</span>
            <span style={{ fontSize: 20, fontWeight: 900 }}>{res.s1} : {res.s2}</span>
            {res.scorer && <span style={{ fontSize: 12, color: C.muted }}>⚽ {res.scorer}</span>}
            {res.yellow && <span style={{ fontSize: 12, color: C.gold }}>🟨 {res.yellow}</span>}
          </div>
          {pred ? (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, flexWrap: "wrap",
              background: pts > 0 ? C.green+"18" : C.red+"18", borderRadius: 10, padding: "8px 12px" }}>
              <span style={{ fontSize: 12, color: C.muted }}>
                Прогноз: {pred.s1}:{pred.s2}{pred.scorer ? ` · ⚽ ${pred.scorer}` : ""}{pred.yellow ? ` · 🟨 ${pred.yellow}` : ""}
              </span>
              <span style={{ fontWeight: 900, color: pts > 0 ? C.green : C.red, fontSize: 15 }}>
                {pts > 0 ? `+${pts}` : "0"} бал.
              </span>
            </div>
          ) : (
            <div style={{ textAlign: "center", fontSize: 12, color: C.muted }}>Ти не зробив прогноз на цей матч</div>
          )}
        </div>
      )}

      {/* Time-locked but no result yet — show countdown or locked msg */}
      {m.status === "upcoming" && !res && locked && (
        <div style={{ textAlign: "center", padding: "10px", borderRadius: 10, background: C.border+"55" }}>
          {live ? (
            <div style={{ fontSize: 12, color: C.dim }}>
              {pred
                ? <span style={{ color: C.accent }}>✓ Твій прогноз: {pred.s1}:{pred.s2}{pred.scorer ? ` · ⚽ ${pred.scorer}` : ""}</span>
                : <span style={{ color: C.muted }}>Ти не зробив прогноз на цей матч</span>
              }
            </div>
          ) : (
            <div>
              <div style={{ fontSize: 13, color: C.muted }}>🔒 Прийом прогнозів закрито — матч розпочався</div>
              {pred && <div style={{ fontSize: 12, color: C.accent, marginTop: 4 }}>✓ Прогноз: {pred.s1}:{pred.s2}{pred.scorer ? ` · ⚽ ${pred.scorer}` : ""}</div>}
            </div>
          )}
        </div>
      )}

      {/* Open for prediction */}
      {m.status === "upcoming" && !res && !locked && (
        <div>
          {pred && !draft[m.id] && (
            <div style={{ fontSize: 12, color: C.accent, textAlign: "center", marginBottom: 8 }}>
              ✓ Прогноз: {pred.s1}:{pred.s2}{pred.scorer ? ` · ⚽ ${pred.scorer}` : ""}{pred.yellow ? ` · 🟨 ${pred.yellow}` : ""}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
            <input type="number" min="0" max="20" placeholder="0"
              value={getPredField(m.id, "s1")}
              onChange={e => setDraftField(m.id, "s1", e.target.value)}
              style={{ width: 52, height: 42, borderRadius: 8, border: `1px solid ${C.border}`, background: C.surf, color: C.text, fontSize: 20, fontWeight: 800, textAlign: "center", outline: "none" }}
            />
            <div style={{ color: C.muted, fontWeight: 900, fontSize: 18, flex: 1, textAlign: "center" }}>:</div>
            <input type="number" min="0" max="20" placeholder="0"
              value={getPredField(m.id, "s2")}
              onChange={e => setDraftField(m.id, "s2", e.target.value)}
              style={{ width: 52, height: 42, borderRadius: 8, border: `1px solid ${C.border}`, background: C.surf, color: C.text, fontSize: 20, fontWeight: 800, textAlign: "center", outline: "none" }}
            />
          </div>

          {/* Scorer dropdown */}
          <div style={{ marginBottom: 8 }}>
            <label style={{ fontSize: 11, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px", display: "block", marginBottom: 4 }}>
              ⚽ Перший бомбардир (+{SCORING.scorer} бал., необов.)
            </label>
            {squad1.length > 0 ? (
              <select value={scorerValue} onChange={e => setDraftField(m.id, "scorer", e.target.value)}
                style={{ width: "100%", padding: "9px 12px", borderRadius: 8,
                  border: `1px solid ${scorerValue ? C.accent+"88" : C.border}`,
                  background: C.surf, color: scorerValue ? C.text : C.muted, fontSize: 14, outline: "none", cursor: "pointer" }}>
                <option value="">— Оберіть гравця —</option>
                <optgroup label={m.team1.replace(/[^\w\s\u0400-\u04FF]/g,"").trim()}>
                  {squad1.map(p => <option key={p} value={p}>{p}</option>)}
                </optgroup>
                <optgroup label={m.team2.replace(/[^\w\s\u0400-\u04FF]/g,"").trim()}>
                  {squad2.map(p => <option key={p} value={p}>{p}</option>)}
                </optgroup>
              </select>
            ) : (
              <input type="text" placeholder="Прізвище гравця..."
                value={scorerValue} onChange={e => setDraftField(m.id, "scorer", e.target.value)}
                style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.surf, color: C.text, fontSize: 14, outline: "none", boxSizing: "border-box" }}
              />
            )}
          </div>

          {/* Yellow card dropdown */}
          <div style={{ marginBottom: 10 }}>
            <label style={{ fontSize: 11, color: C.gold, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px", display: "block", marginBottom: 4 }}>
              🟨 Перша жовта картка (+{SCORING.yellow} бал., необов.)
            </label>
            {squad1.length > 0 ? (
              <select value={yellowValue} onChange={e => setDraftField(m.id, "yellow", e.target.value)}
                style={{ width: "100%", padding: "9px 12px", borderRadius: 8,
                  border: `1px solid ${yellowValue ? C.gold+"88" : C.border}`,
                  background: C.surf, color: yellowValue ? C.text : C.muted, fontSize: 14, outline: "none", cursor: "pointer" }}>
                <option value="">— Оберіть гравця —</option>
                <optgroup label={m.team1.replace(/[^\w\s\u0400-\u04FF]/g,"").trim()}>
                  {squad1.map(p => <option key={p} value={p}>{p}</option>)}
                </optgroup>
                <optgroup label={m.team2.replace(/[^\w\s\u0400-\u04FF]/g,"").trim()}>
                  {squad2.map(p => <option key={p} value={p}>{p}</option>)}
                </optgroup>
              </select>
            ) : (
              <input type="text" placeholder="Прізвище гравця..."
                value={yellowValue} onChange={e => setDraftField(m.id, "yellow", e.target.value)}
                style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.surf, color: C.text, fontSize: 14, outline: "none", boxSizing: "border-box" }}
              />
            )}
          </div>

          <button onClick={() => savePred(m.id)} style={{
            width: "100%", padding: "11px", borderRadius: 10, border: "none",
            background: `linear-gradient(135deg, ${C.accent}, #2563eb)`,
            color: "#fff", fontWeight: 800, fontSize: 14, cursor: "pointer",
          }}>{pred ? "Оновити прогноз" : "Зберегти прогноз"}</button>
        </div>
      )}
    </div>
  );
}
