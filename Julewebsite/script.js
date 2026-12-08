
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = 900;
const H = 500;
const GROUND = 420;

let state = "menu";
let frame = 0;
let score = 0;
let cookies = Number(localStorage.getItem("cookies")) || 0;
let lives = 3;
let best = Number(localStorage.getItem("best")) || 0;

let obstacles = [];
let pickups = [];
let snow = [];
let particles = [];

let keys = {};
let shake = 0;

const skins = [
    {id:"classic", name:"CLASSIC", price:0, color:"#dc263e"},
    {id:"ice", name:"ICE", price:15, color:"#45d9ff"},
    {id:"shadow", name:"SHADOW", price:30, color:"#292943"},
    {id:"gold", name:"GOLD", price:50, color:"#ffc928"},
    {id:"toxic", name:"TOXIC", price:80, color:"#75e84a"},
    {id:"purple", name:"PURPLE", price:120, color:"#a66cff"}
];

let owned = JSON.parse(
    localStorage.getItem("ownedSkins") || '["classic"]'
);

let selected = localStorage.getItem("selectedSkin") || "classic";

if (!owned.includes("classic")) owned.push("classic");

if (!skins.some(s => s.id === selected) || !owned.includes(selected)) {
    selected = "classic";
}

const player = {
    x: 120,
    y: GROUND - 55,
    w: 38,
    h: 55,
    vy: 0,
    jumping: false,
    dash: 0,
    dashCooldown: 0,
    invincible: 0
};

// SOUND SYSTEM
const sounds = {
    jump: new Audio("assets/sfx/jump.wav"),
    dash: new Audio("assets/sfx/dash.wav"),
    hit: new Audio("assets/sfx/hit.wav"),
    cookie: new Audio("assets/sfx/cookie.wav"),
    buy: new Audio("assets/sfx/buy.wav"),
    gameover: new Audio("assets/sfx/gameover.wav")
};

function playSound(name) {
    const sound = sounds[name];
    if (!sound) return;

    sound.currentTime = 0;
    sound.volume = 0.4;
    sound.play().catch(() => {});
}

// BACKGROUND
for (let i = 0; i < 110; i++) {
    snow.push({
        x: Math.random() * W,
        y: Math.random() * H,
        speed: 1 + Math.random() * 2,
        size: 1 + Math.random() * 3
    });
}

// INPUT
document.addEventListener("keydown", e => {
    if (["Space","ArrowUp","ArrowLeft","ArrowRight"].includes(e.code)) {
        e.preventDefault();
    }

    keys[e.code] = true;
});

document.addEventListener("keyup", e => {
    keys[e.code] = false;
});

document.getElementById("play-button").onclick = () => {
    if (state === "menu" || state === "over") {
        startGame();
    }
};

// SHOP
function saveShop() {
    localStorage.setItem("cookies", cookies);
    localStorage.setItem("ownedSkins", JSON.stringify(owned));
    localStorage.setItem("selectedSkin", selected);
}

function renderShop() {
    document.getElementById("shop-balance").textContent = cookies;
    document.getElementById("cookies").textContent = cookies;

    const grid = document.getElementById("skin-grid");
    grid.innerHTML = "";

    skins.forEach(skin => {
        const has = owned.includes(skin.id);
        const equipped = selected === skin.id;

        const card = document.createElement("div");
        card.className = "skin-card";

        const art = document.createElement("div");
        art.className = "skin-art";
        art.style.background = skin.color;

        const title = document.createElement("h3");
        title.textContent = skin.name;

        const price = document.createElement("p");
        price.textContent = skin.price === 0
            ? "FREE"
            : skin.price + " COOKIES";

        const button = document.createElement("button");

        button.textContent = equipped
            ? "EQUIPPED"
            : has ? "EQUIP" : "BUY";

        button.disabled = equipped || (!has && cookies < skin.price);

        button.onclick = () => {
            if (owned.includes(skin.id)) {
                selected = skin.id;
            } else if (cookies >= skin.price) {
                cookies -= skin.price;
                owned.push(skin.id);
                selected = skin.id;
                playSound("buy");
            } else {
                return;
            }

            saveShop();
            renderShop();
        };

        card.append(art, title, price, button);
        grid.appendChild(card);
    });
}

// GAME START
function startGame() {
    state = "playing";

    score = 0;
    lives = 3;
    frame = 0;

    obstacles = [];
    pickups = [];
    particles = [];

    player.x = 120;
    player.y = GROUND - player.h;
    player.vy = 0;
    player.jumping = false;
    player.dash = 0;
    player.dashCooldown = 0;
    player.invincible = 0;

    document.getElementById("overlay").classList.add("hidden");

    updateHUD();
}

// GAME OVER
function gameOver() {
    state = "over";

    best = Math.max(best, score);
    localStorage.setItem("best", best);

    document.getElementById("overlay-title").textContent =
        "GAME OVER";

    document.getElementById("overlay-text").textContent =
        "SCORE: " + score + " | BEST: " + best;

    document.getElementById("play-button").textContent =
        "PLAY AGAIN";

    document.getElementById("overlay").classList.remove("hidden");

    playSound("gameover");
}

// HUD
function updateHUD() {
    document.getElementById("score").textContent = score;
    document.getElementById("cookies").textContent = cookies;
    document.getElementById("lives").textContent = lives;
    document.getElementById("best").textContent = best;
    document.getElementById("shop-balance").textContent = cookies;
}

// DRAWING
function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
}

function background() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#10162e");
    gradient.addColorStop(1, "#334b68");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Moon
    box(740, 65, 55, 55, "#e9edcf");

    // Buildings
    for (let i = 0; i < 12; i++) {
        let x = i * 90;

        box(x, 260, 65, 160, "#18233e");

        for (let j = 0; j < 6; j++) {
            box(x + 12 + (j % 2) * 27,
                280 + Math.floor(j / 2) * 40,
                9, 14, "#e9c86b");
        }
    }

    // Ground
    box(0, GROUND, W, H - GROUND, "#e8f3ff");
    box(0, GROUND, W, 7, "#ffffff");

    for (let i = 0; i < 30; i++) {
        let x = (i * 113 - frame * 5) % W;
        if (x < 0) x += W;
        box(x, 450 + (i % 3) * 12, 20, 3, "#b6cce3");
    }
}

function drawSnow() {
    snow.forEach(s => {
        box(s.x, s.y, s.size, s.size, "white");

        s.y += s.speed;
        s.x -= 0.4;

        if (s.y > H) {
            s.y = -5;
            s.x = Math.random() * W;
        }

        if (s.x < 0) s.x = W;
    });
}

function drawPlayer() {
    if (player.invincible > 0 && frame % 8 < 4) return;

    const x = player.x;
    const y = player.y;
    const color = skins.find(s => s.id === selected).color;

    // Legs
    box(x + 5, y + 42, 12, 13, "#20263b");
    box(x + 25, y + 42, 12, 13, "#20263b");

    // Boots
    box(x + 2, y + 51, 16, 5, "#111111");
    box(x + 24, y + 51, 16, 5, "#111111");

    // Body
    box(x + 3, y + 19, 37, 29, color);

    // Belt
    box(x + 3, y + 37, 37, 6, "#111111");
    box(x + 18, y + 37, 7, 6, "#ffe36e");

    // Face
    box(x + 7, y + 2, 29, 24, "#efbd91");

    // Beard
    box(x + 6, y + 17, 31, 12, "#ffffff");
    box(x + 12, y + 24, 19, 5, "#ffffff");

    // Sunglasses
    box(x + 7, y + 9, 14, 7, "#111111");
    box(x + 23, y + 9, 14, 7, "#111111");

    // Hat
    box(x + 5, y - 5, 33, 9, color);
    box(x + 12, y - 17, 20, 14, color);
    box(x + 7, y - 7, 33, 5, "white");
    box(x + 25, y - 19, 10, 7, "white");
}

function drawObstacle(o) {
    if (o.type === "snowball") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(o.x + 18, o.y + 18, 18, 0, Math.PI * 2);
        ctx.fill();
        box(o.x + 7, o.y + 8, 5, 4, "#b9eaff");
    } else {
        // Gingerbread enemy
        box(o.x + 7, o.y, 20, 15, "#a85a2a");
        box(o.x, o.y + 13, 34, 23, "#a85a2a");
        box(o.x + 6, o.y + 18, 5, 4, "white");
        box(o.x + 23, o.y + 18, 5, 4, "white");
        box(o.x + 8, o.y + 28, 6, 8, "#ffffff");
        box(o.x + 21, o.y + 28, 6, 8, "#ffffff");
    }
}

function drawPickup(p) {
    const y = p.y + Math.sin(frame * 0.1 + p.offset) * 5;

    box(p.x + 8, y, 20, 27, "#a85a2a");
    box(p.x + 11, y - 8, 14, 12, "#a85a2a");

    box(p.x + 11, y - 4, 3, 3, "white");
    box(p.x + 21, y - 4, 3, 3, "white");

    box(p.x + 15, y + 10, 5, 5, "#ffe36e");
    box(p.x + 15, y + 19, 5, 5, "#ffe36e");
}

function burst(x, y, color) {
    for (let i = 0; i < 10; i++) {
        particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 7,
            vy: (Math.random() - 0.5) * 7,
            life: 25,
            color
        });
    }
}

function drawParticles() {
    particles.forEach(p => {
        box(p.x, p.y, 5, 5, p.color);
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
    });

    particles = particles.filter(p => p.life > 0);
}

// SPAWNING
function spawn() {
    if (frame % Math.max(45, 95 - Math.floor(score / 5)) === 0) {
        obstacles.push({
            x: W + 30,
            y: GROUND - 36,
            w: 36,
            h: 36,
            type: "snowball",
            hit: false
        });
    }

    if (frame % 220 === 0) {
        obstacles.push({
            x: W + 30,
            y: GROUND - 36,
            w: 34,
            h: 36,
            type: "ginger",
            hit: false
        });
    }

    if (frame % 100 === 0) {
        pickups.push({
            x: W + 30,
            y: GROUND - 85 - Math.random() * 75,
            offset: Math.random() * 10
        });
    }
}

// COLLISION
function collides(a, b) {
    return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
    );
}

function update() {
    if (state !== "playing") return;

    frame++;

    let speed = 5 + Math.min(5, score * 0.12);

    // Movement
    if (keys.KeyA || keys.ArrowLeft) {
        player.x -= 4;
    }

    if (keys.KeyD || keys.ArrowRight) {
        player.x += 4;
    }

    // Jump
    if ((keys.Space || keys.KeyW || keys.ArrowUp) &&
        !player.jumping) {

        player.vy = -13;
        player.jumping = true;
        playSound("jump");
    }

    // Dash
    if ((keys.ShiftLeft || keys.ShiftRight) &&
        player.dashCooldown <= 0) {

        player.dash = 12;
        player.dashCooldown = 100;
        playSound("dash");
    }

    if (player.dash > 0) {
        player.x += 9;
        player.dash--;
    }

    if (player.dashCooldown > 0) player.dashCooldown--;
    if (player.invincible > 0) player.invincible--;

    // Gravity
    player.vy += 0.65;
    player.y += player.vy;

    if (player.y + player.h >= GROUND) {
        player.y = GROUND - player.h;
        player.vy = 0;
        player.jumping = false;
    }

    player.x = Math.max(0, Math.min(W - player.w, player.x));

    spawn();

    // Obstacles
    obstacles.forEach(o => {
        o.x -= speed;

        if (!o.hit && player.invincible <= 0 &&
            player.dash <= 0 && collides(player, o)) {

            o.hit = true;
            lives--;

            player.invincible = 90;
            shake = 10;

            playSound("hit");
            burst(player.x + 20, player.y + 20, "#ff405e");

            if (lives <= 0) {
                gameOver();
            }
        }
    });

    obstacles = obstacles.filter(o => o.x > -60);

    // Pickups
    pickups.forEach(p => {
        const target = {
            x: p.x,
            y: p.y - 8,
            w: 36,
            h: 40
        };

        if (!p.collected && collides(player, target)) {
            p.collected = true;
            cookies++;

            burst(p.x + 15, p.y, "#ffe36e");

            playSound("cookie");
            saveShop();
            renderShop();
        }

        p.x -= speed;
    });

    pickups = pickups.filter(p => !p.collected && p.x > -50);

    // Score
    if (frame % 6 === 0) {
        score++;
    }

    if (shake > 0) shake--;

    updateHUD();
}

// MAIN DRAW
function draw() {
    ctx.save();

    if (shake > 0) {
        ctx.translate(
            (Math.random() - 0.5) * shake,
            (Math.random() - 0.5) * shake
        );
    }

    background();
    drawSnow();

    pickups.forEach(drawPickup);
    obstacles.forEach(drawObstacle);

    drawParticles();

    if (state === "playing") {
        drawPlayer();
    } else if (state === "menu") {
        drawPlayer();
    }

    ctx.restore();
}

// MAIN LOOP
function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

// INITIALIZE
document.getElementById("overlay-title").textContent =
    "WINTER CHAOS";

document.getElementById("overlay-text").textContent =
    "SURVIVE THE WINTER.";

document.getElementById("play-button").textContent =
    "PLAY GAME";

renderShop();
updateHUD();
loop();
