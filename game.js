// --- Βασικές Μεταβλητές Παιχνιδιού ---
let gold = 1000;
let prestige = 100;
let currentWave = 0;
const totalWaves = 10;
let units = [];
let enemies = [];
let gameInterval;
let waveInterval;
let isPlacingUnit = false;
let selectedUnitType = null;
const ENEMY_SPEED = 2; // Ταχύτητα κίνησης εχθρών
const TILE_SIZE = 10; // Για τον υπολογισμό εμβέλειας/σύγκρουσης

// --- Στατιστικά Μονάδων/Εχθρών ---
const UNIT_STATS = {
    guard: { name: 'Φρουρός', cost: 100, health: 100, damage: 10, range: 40 },
    militia: { name: 'Πολιτοφύλακας', cost: 50, health: 60, damage: 5, range: 30 }
};
const ENEMY_STATS = {
    rioter: { name: 'Στασιαστής', health: 40, damage: 5, goldValue: 10 },
    arsonist: { name: 'Πυρπολητής', health: 60, damage: 15, goldValue: 15 }
};

// --- Αντικείμενα Κτιρίων και Στόχων ---
const buildings = {
    palace: { health: 100, target: { x: 730, y: 80 }, element: document.getElementById('palace') },
    hagiaSophia: { health: 100, target: { x: 330, y: 80 }, element: document.getElementById('hagia-sophia') },
    agora: { health: 100, target: { x: 530, y: 330 }, element: document.getElementById('agora') }
};
const ENEMY_START = { x: 100, y: 530 }; // Θέση Ιππόδρομου

// --- Λογική Έναρξης ---
function startGame() {
    // Καθαρισμός προηγούμενης κατάστασης
    clearInterval(gameInterval);
    clearInterval(waveInterval);
    document.querySelectorAll('.unit, .enemy').forEach(el => el.remove());
    units = [];
    enemies = [];
    
    // Επαναφορά τιμών
    gold = 1000;
    prestige = 100;
    currentWave = 0;
    
    // Επαναφορά Ζωής Κτιρίων
    for (let key in buildings) {
        buildings[key].health = 100;
        buildings[key].element.setAttribute('data-health', 100);
    }

    logEvent("Η Στάση ξεκινά! Τοποθέτησε Φρουρούς.");
    updateUI();
    
    gameInterval = setInterval(gameLoop, 100); // Κύριος βρόχος παιχνιδιού (10 φορές το δευτερόλεπτο)
    waveInterval = setInterval(startEnemyWaves, 15000); // Κάθε 15 δευτερόλεπτα νέο κύμα
}

// --- Βασικός Βρόχος Παιχνιδιού ---
function gameLoop() {
    // 1. Παραγωγή Πόρων (από την Αγορά)
    if (buildings.agora.health > 0) {
        gold += 10;
    }

    // 2. Κίνηση Εχθρών & Επίθεση σε Κτίρια
    moveEnemies();
    
    // 3. Μάχη Μονάδων
    checkCollisionsAndCombat();
    
    // 4. Ενημέρωση UI
    updateUI();

    // 5. Έλεγχος Συνθηκών Νίκης/Ήττας
    if (prestige <= 0 || (buildings.palace.health <= 0 && buildings.hagiaSophia.health <= 0)) {
        endGame('Ήττα! Οι στασιαστές νίκησαν και ο Υπάτιος στέφθηκε Αυτοκράτορας.');
    } else if (currentWave > totalWaves && enemies.length === 0) {
        endGame('Νίκη! Καταπνίξατε τη Στάση και ανακτήσατε τον έλεγχο.');
    }
}

// --- Λογική Κυμάτων Εχθρών ---
function startEnemyWaves() {
    if (currentWave >= totalWaves) return;
    
    currentWave++;
    logEvent(`🌊 Έρχεται Κύμα ${currentWave}!`);
    
    const baseRioters = 5 + currentWave * 2;
    const arsonists = Math.floor(currentWave / 3); 

    // Δημιουργία στασιαστών
    for (let i = 0; i < baseRioters; i++) {
        setTimeout(() => createEnemy('rioter'), i * 500); // Εκκίνηση με καθυστέρηση
    }
    
    // Δημιουργία πυρπολητών
    for (let i = 0; i < arsonists; i++) {
        setTimeout(() => createEnemy('arsonist'), (baseRioters + i) * 500); 
    }
}

function createEnemy(type) {
    const stats = ENEMY_STATS[type];
    const targetKeys = Object.keys(buildings);
    // Επιλέγει τυχαία στόχο μεταξύ Παλατιού και Αγίας Σοφίας
    const targetKey = Math.random() < 0.5 ? 'palace' : 'hagiaSophia';

    const enemyElement = document.createElement('div');
    enemyElement.className = 'enemy';
    enemyElement.textContent = type === 'rioter' ? 'Σ' : 'Π';
    
    const x = ENEMY_START.x + Math.random() * 50 - 25; // Τυχαία θέση γύρω από τον Ιππόδρομο
    const y = ENEMY_START.y + Math.random() * 50 - 25;

    enemyElement.style.left = `${x}px`;
    enemyElement.style.top = `${y}px`;
    document.getElementById('game-map').appendChild(enemyElement);

    enemies.push({ 
        type: type, 
        x: x, 
        y: y, 
        element: enemyElement, 
        health: stats.health, 
        damage: stats.damage,
        target: buildings[targetKey].target // Ορίζει τον στόχο (π.χ. Αγία Σοφία)
    });
}

// --- Λογική Κίνησης Εχθρών ---
function moveEnemies() {
    for (let i = 0; i < enemies.length; i++) {
        let enemy = enemies[i];
        const target = enemy.target;

        let dx = target.x - enemy.x;
        let dy = target.y - enemy.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > TILE_SIZE) { // Αν ο εχθρός απέχει πάνω από 10 pixels
            // Κίνηση προς τον στόχο
            enemy.x += (dx / distance) * ENEMY_SPEED;
            enemy.y += (dy / distance) * ENEMY_SPEED;
            
            enemy.element.style.left = `${enemy.x}px`;
            enemy.element.style.top = `${enemy.y}px`;
        } else {
            // Ο εχθρός έφτασε σε κτίριο!
            const targetBuilding = Object.values(buildings).find(b => b.target === target);

            if (targetBuilding && targetBuilding.health > 0) {
                targetBuilding.health -= enemy.damage; 
                targetBuilding.health = Math.max(0, targetBuilding.health);
                logEvent(`🚨 Το ${targetBuilding.element.id} δέχτηκε επίθεση!`);
                prestige -= 1;
            }
            
            // Καταστροφή του εχθρού (έκανε τη ζημιά του)
            enemy.element.remove();
            enemies.splice(i, 1);
            i--; 
        }
    }
}

// --- Λογική Μάχης Μονάδων ---
function checkCollisionsAndCombat() {
    for (let i = 0; i < units.length; i++) {
        const unit = units[i];
        
        // Βρίσκει τον πιο κοντινό εχθρό εντός εμβέλειας
        const closestEnemy = enemies.reduce((closest, enemy) => {
            const dist = Math.sqrt(Math.pow(unit.x - enemy.x, 2) + Math.pow(unit.y - enemy.y, 2));
            if (dist <= unit.range && (closest === null || dist < closest.distance)) {
                return { enemy: enemy, distance: dist };
            }
            return closest;
        }, null);

        if (closestEnemy) {
            // Η μονάδα επιτίθεται στον εχθρό
            closestEnemy.enemy.health -= unit.damage;
            
            // Ο εχθρός επιτίθεται στη μονάδα
            unit.health -= closestEnemy.enemy.damage * 0.2; // Οι μονάδες είναι πιο δυνατές
            
            // Έλεγχος καταστροφής εχθρού
            if (closestEnemy.enemy.health <= 0) {
                gold += ENEMY_STATS[closestEnemy.enemy.type].goldValue;
                logEvent(`Ο ${unit.type} εξουδετέρωσε στασιαστή.`);
                closestEnemy.enemy.element.remove();
                enemies.splice(enemies.indexOf(closestEnemy.enemy), 1);
            }

            // Έλεγχος καταστροφής μονάδας
            if (unit.health <= 0) {
                logEvent(`Μονάδα ${unit.type} καταστράφηκε!`);
                unit.element.remove();
                units.splice(i, 1);
                i--;
            }
        }
    }
}


// --- Λειτουργίες UI ---

function updateUI() {
    document.getElementById('gold').textContent = `💰 Χρυσός: ${gold}`;
    document.getElementById('prestige').textContent = `👑 Γόητρο: ${prestige}%`;
    document.getElementById('wave').textContent = `🌊 Κύμα: ${currentWave} / ${totalWaves}`;

    // Ενημέρωση Ζωής Κτιρίων και οπτική απεικόνιση
    for (let key in buildings) {
        const b = buildings[key];
        b.element.textContent = `${b.element.id.replace(/-/g, ' ')} (${b.health}% Ζωή)`;
        b.element.style.opacity = b.health / 100 + 0.2; // Γίνεται πιο διάφανο όσο χάνει ζωή
        b.element.setAttribute('data-health', b.health);
    }
}

function logEvent(message) {
    const logDiv = document.getElementById('log');
    const p = document.createElement('p');
    p.textContent = message;
    // Περιορισμός του log
    if (logDiv.children.length > 15) {
        logDiv.removeChild(logDiv.lastChild);
    }
    logDiv.prepend(p);
}

function endGame(message) {
    clearInterval(gameInterval);
    clearInterval(waveInterval);
    document.getElementById('message-overlay').textContent = message;
    document.getElementById('message-overlay').style.display = 'flex';
}

// --- Λογική Τοποθέτησης Μονάδων ---

document.querySelectorAll('#controls button[data-type]').forEach(button => {
    button.addEventListener('click', () => {
        const type = button.getAttribute('data-type');
        const cost = UNIT_STATS[type].cost;
        if (gold >= cost) {
            isPlacingUnit = true;
            selectedUnitType = type;
            logEvent(`Επιλέξατε ${UNIT_STATS[type].name}. Κάντε κλικ στο χάρτη για τοποθέτηση.`);
        } else {
            logEvent("Ανεπαρκής Χρυσός.");
        }
    });
});

document.getElementById('game-map').addEventListener('click', (event) => {
    if (isPlacingUnit) {
        const type = selectedUnitType;
        const stats = UNIT_STATS[type];
        
        gold -= stats.cost;
        isPlacingUnit = false;
        
        const unitElement = document.createElement('div');
        unitElement.className = 'unit';
        unitElement.textContent = type === 'guard' ? 'Φ' : 'Π';
        
        const x = event.offsetX;
        const y = event.offsetY;
        
        unitElement.style.left = `${x - 12.5}px`; // Κεντράρισμα
        unitElement.style.top = `${y - 12.5}px`;
        document.getElementById('game-map').appendChild(unitElement);
        
        units.push({ 
            type: type, 
            x: x, 
            y: y, 
            element: unitElement, 
            health: stats.health, 
            damage: stats.damage, 
            range: stats.range 
        });

        logEvent(`Τοποθετήθηκε ${stats.name}.`);
        updateUI();
    }
});

// --- Λογική Ικανοτήτων ---

document.getElementById('ability-theodora').addEventListener('click', () => {
    const cost = 500;
    if (gold >= cost) {
        gold -= cost;
        prestige = Math.min(100, prestige + 15); 
        logEvent("👑 Η Θεοδώρα έδωσε θάρρος: Το Γόητρο αυξήθηκε!");
        updateUI();
    } else {
        logEvent("Ανεπαρκής Χρυσός για τη Συμβουλή της Αυτοκράτειρας.");
    }
});