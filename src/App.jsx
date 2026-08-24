import React, { useState, useEffect, useRef } from 'react';
import {
  Droplet, Languages, Brain, BookOpen, Dumbbell, Sparkles, CheckCircle2,
  Star, Trash2, Plus, X, Clapperboard, Wallet, Quote, ListChecks, CalendarDays, Sun, Copy,
  Bell, Bookmark, Download, Upload, Pencil, Search, Link2, Save, ChevronRight, AlertTriangle
} from 'lucide-react';
import './storage.js';
import { storage } from './storage.js';
import { requestNotificationPermission, sendNotification } from './notifications.js';

/* ---------------------------------------------------------------- */
/* constants                                                          */
/* ---------------------------------------------------------------- */

const STORAGE_KEY = 'bitacora-v1';

const DAYS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const DAY_LABELS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const DAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const TYPE_COLORS = {
  rutina: '#B8AFA0',
  aprendizaje: '#FF6B47',
  trabajo: '#5A5648',
  traslado: '#8A8377',
  ejercicio: '#5FC9B8',
  libre: '#F2C14E',
  revision: '#F2C14E',
  descanso: '#3A352C',
};

const TYPE_LABELS = {
  rutina: 'Rutina',
  aprendizaje: 'Aprendizaje',
  trabajo: 'Trabajo',
  traslado: 'Traslado',
  ejercicio: 'Ejercicio',
  libre: 'Libre',
  revision: 'Revisión',
  descanso: 'Descanso',
};

const HABIT_ICONS = {
  droplet: Droplet,
  languages: Languages,
  brain: Brain,
  book: BookOpen,
  dumbbell: Dumbbell,
  sparkles: Sparkles,
  check: CheckCircle2,
};

const TABS = [
  { id: 'hoy', label: 'Hoy', icon: Sun },
  { id: 'semana', label: 'Semana', icon: CalendarDays },
  { id: 'plantillas', label: 'Plantillas', icon: Save },
  { id: 'habitos', label: 'Hábitos', icon: Dumbbell },
  { id: 'mes', label: 'Mes', icon: Star },
  { id: 'pendientes', label: 'Pendientes', icon: ListChecks },
  { id: 'recordatorios', label: 'Recordatorios', icon: Bell },
  { id: 'metas', label: 'Metas', icon: Wallet },
  { id: 'frases', label: 'Frases', icon: Quote },
];

const TASK_CATEGORIES = [
  { id: 'general', label: 'Generales' },
  { id: 'diario', label: 'Diarios' },
  { id: 'semanal', label: 'Semanales' },
  { id: 'mensual', label: 'Mensuales' },
];

const MOODS = [
  { id: 'mal', emoji: '😞', label: 'Mal día' },
  { id: 'regular', emoji: '😐', label: 'Regular' },
  { id: 'bien', emoji: '🙂', label: 'Buen día' },
  { id: 'excelente', emoji: '🤩', label: 'Excelente' },
];

/* ---------------------------------------------------------------- */
/* helpers                                                            */
/* ---------------------------------------------------------------- */

function pad(n) { return String(n).padStart(2, '0'); }
function todayKey(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function jsDayToIndex(jsDay) { return jsDay === 0 ? 6 : jsDay - 1; }
function timeToMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); }
function dayOfYear(d) { const start = new Date(d.getFullYear(), 0, 0); return Math.floor((d - start) / 86400000); }

function groupBy(arr, key) {
  return arr.reduce((acc, item) => {
    const k = item[key];
    if (!acc[k]) acc[k] = [];
    acc[k].push(item);
    return acc;
  }, {});
}

let idCounter = 0;
function genId() { idCounter += 1; return 'id_' + Date.now() + '_' + idCounter; }

function getStreak(habitLog, habitId, refDate) {
  let streak = 0;
  let d = new Date(refDate);
  const t = todayKey(d);
  if (!(habitLog[t] && habitLog[t][habitId])) {
    d.setDate(d.getDate() - 1);
  }
  while (true) {
    const key = todayKey(d);
    if (habitLog[key] && habitLog[key][habitId]) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else break;
    if (streak > 1000) break;
  }
  return streak;
}

function last7Days(ref = new Date()) {
  const arr = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(ref);
    d.setDate(d.getDate() - i);
    arr.push(d);
  }
  return arr;
}

function getWeekKey(d) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + (4 - dayNum));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${pad(weekNo)}`;
}
function getMonthKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
function getPeriodKey(category, d = new Date()) {
  if (category === 'diario') return todayKey(d);
  if (category === 'semanal') return getWeekKey(d);
  if (category === 'mensual') return getMonthKey(d);
  return 'general';
}

function getDayScore(data, d) {
  const key = todayKey(d);
  const log = data.habitLog[key] || {};
  const total = data.habits.length || 1;
  const done = data.habits.filter(h => log[h.id]).length;
  return done / total;
}

function getOverallStreak(data, refDate = new Date()) {
  let streak = 0;
  let d = new Date(refDate);
  if (getDayScore(data, d) < 0.5) d.setDate(d.getDate() - 1);
  while (true) {
    if (getDayScore(data, d) >= 0.5) { streak++; d.setDate(d.getDate() - 1); } else break;
    if (streak > 1000) break;
  }
  return streak;
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.25);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.3);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch (e) { /* audio not available */ }
}

function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function estimateSizeKB(data) {
  try { return Math.round(new Blob([JSON.stringify(data)]).size / 1024); } catch (e) { return 0; }
}

// drop daily log entries older than N days to keep storage lean over many months of use
function pruneOldLogs(data, keepDays = 270) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - keepDays);
  const cutoffKey = todayKey(cutoff);
  const prune = (obj) => {
    const out = {};
    Object.keys(obj).forEach(k => { if (k >= cutoffKey) out[k] = obj[k]; });
    return out;
  };
  return {
    ...data,
    habitLog: prune(data.habitLog || {}),
    dailyLog: prune(data.dailyLog || {}),
    exerciseLog: prune(data.exerciseLog || {}),
  };
}

/* ---------------------------------------------------------------- */
/* default data                                                       */
/* ---------------------------------------------------------------- */

function defaultData() {
  const weekday = (theme, themeEmoji) => ([
    { start: '06:00', end: '06:20', label: 'Despertar', type: 'rutina', color: '', emoji: '⏰' },
    { start: '06:20', end: '07:00', label: 'Desayuno', type: 'rutina', color: '', emoji: '🍳' },
    { start: '07:00', end: '08:30', label: 'Cursos prioritarios: Humor + Creación de personajes', type: 'aprendizaje', color: '', emoji: '✏️' },
    { start: '08:30', end: '10:00', label: 'Baño y arreglo', type: 'rutina', color: '', emoji: '🚿' },
    { start: '10:00', end: '11:00', label: 'Traslado al trabajo', type: 'traslado', color: '', emoji: '🚌' },
    { start: '11:00', end: '18:00', label: 'Trabajo', type: 'trabajo', color: '', emoji: '💼' },
    { start: '18:00', end: '19:00', label: 'Traslado de regreso', type: 'traslado', color: '', emoji: '🚌' },
    { start: '19:00', end: '19:20', label: 'Antebrazos / postura (Box cuando se pueda inscribir)', type: 'ejercicio', color: '', emoji: '🥊' },
    { start: '19:20', end: '20:00', label: 'Cena', type: 'rutina', color: '', emoji: '🍽️' },
    { start: '20:00', end: '22:30', label: theme, type: 'aprendizaje', color: '', emoji: themeEmoji },
    { start: '22:30', end: '23:00', label: 'Rutina nocturna: cara, pies, dientes', type: 'rutina', color: '', emoji: '✨' },
    { start: '23:00', end: '23:59', label: 'Dormir', type: 'descanso', color: '', emoji: '😴' },
  ]);

  return {
    schedule: {
      lunes: weekday('Ilustración / sketchbook (rotación de cursos)', '🖊️'),
      martes: weekday('Etalonaje / DaVinci Resolve', '🎬'),
      miercoles: weekday('Animación 2D y 3D', '🎞️'),
      jueves: weekday('FL Studio y TouchDesigner', '🎧'),
      viernes: weekday('Diseño web (Figma) + revisión semanal', '💻'),
      sabado: [
        { start: '07:00', end: '08:30', label: 'Despertar, desayuno, listo para salir', type: 'rutina', color: '', emoji: '⏰' },
        { start: '09:00', end: '13:00', label: 'Curso de Stop Motion', type: 'aprendizaje', color: '', emoji: '🎥' },
        { start: '13:00', end: '14:00', label: 'Comida', type: 'rutina', color: '', emoji: '🍽️' },
        { start: '14:00', end: '17:00', label: 'Libre: ilustración, natación o pendientes', type: 'libre', color: '', emoji: '🎨' },
        { start: '17:00', end: '20:00', label: 'Tiempo libre / descanso', type: 'libre', color: '', emoji: '🌿' },
        { start: '20:00', end: '22:00', label: 'Bloque temático a elección + hábitos', type: 'aprendizaje', color: '', emoji: '📚' },
        { start: '22:00', end: '23:00', label: 'Rutina nocturna', type: 'rutina', color: '', emoji: '✨' },
      ],
      domingo: [
        { start: '08:00', end: '09:30', label: 'Despertar y desayuno con calma', type: 'rutina', color: '', emoji: '☕' },
        { start: '09:30', end: '12:00', label: 'Natación / ejercicio + lectura', type: 'libre', color: '', emoji: '🏊' },
        { start: '12:00', end: '14:00', label: 'Comida / tiempo libre', type: 'rutina', color: '', emoji: '🍽️' },
        { start: '14:00', end: '16:00', label: 'Revisión semanal: finanzas, ahorro, avance de cursos', type: 'revision', color: '', emoji: '📊' },
        { start: '16:00', end: '19:00', label: 'Libre: proyectos e ilustración', type: 'libre', color: '', emoji: '🎨' },
        { start: '19:00', end: '21:00', label: 'Cena / tiempo libre', type: 'rutina', color: '', emoji: '🍽️' },
        { start: '21:00', end: '22:30', label: 'Preparar la semana + rutina nocturna', type: 'revision', color: '', emoji: '✨' },
        { start: '22:30', end: '23:30', label: 'Dormir', type: 'descanso', color: '', emoji: '😴' },
      ],
    },
    habits: [
      { id: 'agua', name: 'Tomar agua', icon: 'droplet', emoji: '' },
      { id: 'idioma', name: 'App de idioma (japonés)', icon: 'languages', emoji: '' },
      { id: 'mental', name: 'App mental', icon: 'brain', emoji: '' },
      { id: 'lectura', name: 'Lectura', icon: 'book', emoji: '' },
      { id: 'ejercicio', name: 'Antebrazos / postura', icon: 'dumbbell', emoji: '' },
      { id: 'nocturna', name: 'Rutina nocturna', icon: 'sparkles', emoji: '' },
      { id: 'revision', name: 'Revisar pendientes de hoy', icon: 'check', emoji: '' },
    ],
    habitLog: {},
    dailyLog: {},
    tasks: [
      { id: genId(), text: 'Investigar trámite de cédula profesional (carrera técnica)', done: false, important: true, category: 'general' },
      { id: genId(), text: 'Investigar trámite de título universitario', done: false, important: true, category: 'general' },
    ],
    taskLog: {},
    goals: [
      { id: 'tablet', name: 'Tablet para animar', target: 8000, saved: 0 },
      { id: 'pc', name: 'PC nueva', target: 25000, saved: 0 },
      { id: 'impresora', name: 'Impresora 3D', target: 6000, saved: 0 },
      { id: 'japon', name: 'Viaje a Japón', target: 40000, saved: 0 },
    ],
    weeklyIncome: 2500,
    courses: [
      { id: genId(), title: 'El Arte del Humor en Tiempos Difíciles', author: 'Trino Camacho Orozco', progress: 0, priority: true, active: true, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Sketchbook: creación de personajes a partir de personas', author: 'Diego & Sebastian Ramirez Jacinto', progress: 15, priority: true, active: true, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Técnicas de dibujo en sketchbook para principiantes', author: 'Lobón Leal', progress: 0, priority: false, active: false, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Sketchbook fantástico', author: 'Dibujante Nocturno', progress: 0, priority: false, active: false, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Ejercicios en cuaderno para crecer como artista', author: 'Sarah van Dongen', progress: 0, priority: false, active: false, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Dibujo expresivo de la figura humana', author: 'Daniel Torrent Riba', progress: 0, priority: false, active: false, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Dibujo anatómico para principiantes', author: 'Miguel Bustos Gómez', progress: 0, priority: false, active: false, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Introducción a la ilustración infantil', author: 'Adolfo Serra', progress: 0, priority: false, active: false, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Imaginería caligráfica', author: 'Cláudio Gil', progress: 0, priority: false, active: false, group: 'Ilustración y creatividad' },
      { id: genId(), title: 'Artbook de moda: figurines en Illustrator', author: 'Mila Moura', progress: 15, priority: false, active: false, group: 'Diseño y moda' },
      { id: genId(), title: 'Etalonaje desde cero', author: 'Cassiana Umetsu', progress: 50, priority: false, active: false, group: 'Edición y animación' },
      { id: genId(), title: 'Animación 2D en clave de humor', author: 'Alexis Moyano', progress: 40, priority: false, active: false, group: 'Edición y animación' },
      { id: genId(), title: 'Diseño web innovador en Figma', author: 'Louis Paquet', progress: 15, priority: false, active: false, group: 'Diseño web y tech' },
      { id: genId(), title: 'Introducción a la IA con Python', author: 'Rodrigo Montemayor', progress: 0, priority: false, active: false, group: 'Diseño web y tech' },
      { id: genId(), title: 'Diario de poesía visual', author: 'Lina Botero', progress: 0, priority: false, active: false, group: 'Escritura' },
    ],
    quotes: [
      'El fracaso es aprender.',
      'Lo intentas, fallas, te levantas. Lo intentas, fallas, te levantas. Cuando ya no puedas más, sigue: tu límite está más allá.',
      'Está bien tener días malos. Pasa, y nos hace más fuertes. No hay que rendirse tan fácil.',
      'No dejes nada para mañana.',
      'No pospongas las cosas.',
    ],
    alarms: [],
    transactions: [],
    exercises: [
      { id: genId(), name: 'Estiramiento de muñeca y antebrazo', sets: '2', reps: '15 seg c/lado' },
      { id: genId(), name: 'Flexiones de muñeca (mancuerna o botella)', sets: '3', reps: '12 reps' },
      { id: genId(), name: 'Plancha (core y postura)', sets: '3', reps: '30 seg' },
      { id: genId(), name: 'Movilidad de hombros y cuello', sets: '2', reps: '10 reps' },
    ],
    exerciseLog: {},
    templates: [],
  };
}

function migrateData(loaded) {
  const def = defaultData();
  return {
    ...def,
    ...loaded,
    schedule: loaded.schedule || def.schedule,
    habits: (loaded.habits || def.habits).map(h => ({ emoji: '', ...h })),
    habitLog: loaded.habitLog || {},
    dailyLog: loaded.dailyLog || {},
    tasks: (loaded.tasks || def.tasks).map(t => ({ category: 'general', courseId: null, ...t })),
    taskLog: loaded.taskLog || {},
    goals: loaded.goals || def.goals,
    weeklyIncome: loaded.weeklyIncome != null ? loaded.weeklyIncome : def.weeklyIncome,
    courses: (loaded.courses || def.courses).map(c => ({ active: false, ...c })),
    quotes: loaded.quotes || def.quotes,
    alarms: loaded.alarms || [],
    transactions: loaded.transactions || [],
    exercises: loaded.exercises || def.exercises,
    exerciseLog: loaded.exerciseLog || {},
    templates: loaded.templates || [],
  };
}

/* ---------------------------------------------------------------- */
/* styles                                                            */
/* ---------------------------------------------------------------- */

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');

.bitacora {
  --bg: #15130F;
  --surface: #211E18;
  --surface-2: #2A261F;
  --ink: #EDE6D8;
  --ink-dim: #B8AFA0;
  --accent: #FF6B47;
  --accent-2: #5FC9B8;
  --accent-3: #F2C14E;
  --line: #3A352C;
  font-family: 'Inter', sans-serif;
  background: var(--bg);
  color: var(--ink);
  min-height: 100vh;
  padding-bottom: 32px;
  -webkit-font-smoothing: antialiased;
}

.bitacora *, .bitacora *::before, .bitacora *::after { box-sizing: border-box; }

.bitacora__container { max-width: 880px; margin: 0 auto; padding: 0 16px; }

.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 20px 0 12px;
  border-bottom: 1px solid var(--line);
  gap: 12px;
}
.header__title {
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 700;
  font-size: 1.5rem;
  letter-spacing: 0.04em;
  display: flex;
  align-items: center;
  gap: 8px;
}
.header__title svg { color: var(--accent); }
.header__date { font-size: 0.9rem; color: var(--ink-dim); margin-top: 4px; }
.header__rec {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 0.8rem;
  color: var(--ink-dim);
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  padding-top: 4px;
}
.header__dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); animation: pulse 2s infinite; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }

.nav { display: flex; gap: 4px; margin: 16px 0; overflow-x: auto; padding-bottom: 4px; }
.nav__btn {
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 500;
  font-size: 0.85rem;
  color: var(--ink-dim);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 14px;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.nav__btn:hover { color: var(--ink); border-color: var(--ink-dim); }
.nav__btn--active { color: var(--bg); background: var(--accent); border-color: var(--accent); }

.section-title {
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 700;
  font-size: 0.9rem;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ink-dim);
  margin: 24px 0 12px;
}
.card { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; }
.empty-hint { color: var(--ink-dim); font-size: 0.85rem; }

/* stats / chart */
.stats-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 8px; }
.streak-badge {
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 700;
  font-size: 1rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 16px;
}
.chart { display: flex; gap: 6px; align-items: flex-end; height: 56px; }
.chart__bar { width: 18px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; }
.chart__bar-fill { width: 100%; background: var(--accent-2); border-radius: 3px 3px 0 0; transition: height 0.3s ease; }
.chart__label { font-family: 'IBM Plex Mono', monospace; font-size: 0.65rem; color: var(--ink-dim); margin-top: 4px; }

/* filmstrip */
.filmstrip { display: flex; gap: 10px; overflow-x: auto; padding: 4px 0 12px; scroll-snap-type: x proximity; }
.frame {
  flex: 0 0 200px;
  scroll-snap-align: start;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
  border-top: 3px solid var(--type-color);
  transition: box-shadow 0.2s ease, transform 0.2s ease;
}
.frame--current { box-shadow: 0 0 0 2px var(--accent); transform: translateY(-2px); }
.frame__sprockets {
  height: 10px;
  background-image: radial-gradient(circle, var(--bg) 3px, transparent 3.6px);
  background-size: 18px 10px;
  background-position: 6px center;
  background-repeat: repeat-x;
}
.frame__body { padding: 10px 12px 12px; }
.frame__time { font-family: 'IBM Plex Mono', monospace; font-size: 0.78rem; color: var(--ink-dim); }
.frame__label { font-size: 0.88rem; margin: 6px 0 8px; line-height: 1.35; min-height: 2.7em; }
.frame__type {
  display: inline-block;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--type-color);
}

/* habits */
.habits-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.habit-chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--surface);
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: left;
  font-family: inherit;
  color: var(--ink);
}
.habit-chip svg { flex-shrink: 0; color: var(--ink-dim); }
.habit-chip__emoji { font-size: 1.25rem; line-height: 1; flex-shrink: 0; }
.habit-chip--done { background: rgba(95,201,184,0.12); border-color: var(--accent-2); }
.habit-chip--done svg { color: var(--accent-2); }
.habit-chip__name { font-size: 0.85rem; line-height: 1.25; }
.habit-chip__streak { font-family: 'IBM Plex Mono', monospace; font-size: 0.7rem; color: var(--accent-3); margin-top: 2px; }

/* mood + notes */
.mood-row { display: flex; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; }
.mood-btn {
  flex: 1;
  min-width: 80px;
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 6px;
  cursor: pointer;
  color: var(--ink-dim);
  font-size: 0.72rem;
  font-family: inherit;
}
.mood-btn--active { border-color: var(--accent-3); color: var(--ink); background: rgba(242,193,78,0.12); }
.notes-textarea {
  width: 100%;
  min-height: 70px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.85rem;
  padding: 10px;
  resize: vertical;
}
.notes-textarea:focus { outline: none; border-color: var(--accent); }

/* timer */
.timer-card { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.timer-display { font-family: 'IBM Plex Mono', monospace; font-size: 2.5rem; letter-spacing: 0.05em; }
.timer-controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: center; }
.timer-controls label { font-size: 0.75rem; color: var(--ink-dim); display: flex; flex-direction: column; gap: 4px; align-items: center; }
.timer-controls input { width: 64px; text-align: center; }

/* alarms */
.alarm-row { display: flex; align-items: center; gap: 8px; padding: 10px 0; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
.alarm-row:last-child { border-bottom: none; }
.day-chips { display: flex; gap: 4px; }
.day-chip {
  width: 26px; height: 26px;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: var(--surface-2);
  color: var(--ink-dim);
  font-size: 0.7rem;
  font-family: 'IBM Plex Mono', monospace;
  cursor: pointer;
}
.day-chip--active { background: var(--accent); color: var(--bg); border-color: var(--accent); }

/* alert banner */
.alert-banner {
  position: sticky;
  top: 8px;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--accent);
  color: var(--bg);
  border-radius: 10px;
  padding: 10px 14px;
  margin-bottom: 12px;
  font-size: 0.9rem;
  font-family: 'Space Grotesk', sans-serif;
}
.alert-banner .icon-btn { color: var(--bg); margin-left: auto; }
.alert-banner .icon-btn:hover { background: rgba(0,0,0,0.15); }

/* quote */
.quote-card {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 1.05rem;
  font-style: italic;
  line-height: 1.5;
  border-left: 3px solid var(--accent);
  padding: 12px 16px;
  background: var(--surface);
  border-radius: 0 10px 10px 0;
}

/* tasks */
.task-row { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
.task-row:last-child { border-bottom: none; }
.task-checkbox {
  width: 20px; height: 20px;
  border-radius: 5px;
  border: 1.5px solid var(--ink-dim);
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  color: var(--accent-2);
  padding: 0;
}
.task-checkbox--done { background: var(--accent-2); border-color: var(--accent-2); color: var(--bg); }
.task-text {
  flex: 1;
  background: transparent;
  border: none;
  border-bottom: 1px solid transparent;
  color: var(--ink);
  font-size: 0.9rem;
  font-family: inherit;
  padding: 4px 0;
  min-width: 80px;
}
.task-text:focus { outline: none; border-bottom: 1px solid var(--accent); }
.task-text--done { color: var(--ink-dim); text-decoration: line-through; }

.icon-btn {
  background: transparent;
  border: none;
  color: var(--ink-dim);
  cursor: pointer;
  padding: 4px;
  display: flex;
  border-radius: 6px;
  flex-shrink: 0;
}
.icon-btn:hover { color: var(--ink); background: var(--surface-2); }
.icon-btn--active { color: var(--accent-3); }

.add-row { display: flex; gap: 8px; margin-top: 12px; }
.text-input, .num-input, .select-input, .time-input {
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.85rem;
  padding: 8px 10px;
  min-width: 0;
}
.text-input { flex: 1; }
.text-input:focus, .num-input:focus, .select-input:focus, .time-input:focus { outline: none; border-color: var(--accent); }

.btn {
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 500;
  font-size: 0.85rem;
  background: var(--accent);
  color: var(--bg);
  border: none;
  border-radius: 8px;
  padding: 8px 14px;
  display: flex; align-items: center; gap: 6px;
  cursor: pointer;
  white-space: nowrap;
}
.btn:hover { opacity: 0.9; }
.btn--ghost { background: transparent; color: var(--ink-dim); border: 1px solid var(--line); }
.btn--ghost:hover { color: var(--ink); border-color: var(--ink-dim); }

/* week */
.week-grid { display: grid; gap: 14px; }
.day-card__header { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
.day-card__title { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 1rem; }
.block-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.block-row:last-child { border-bottom: none; }
.block-row__times {
  display: flex;
  gap: 6px;
  align-items: center;
}
.block-row__times .time-input { width: 90px; flex-shrink: 0; }
.block-row__times .icon-btn { margin-left: auto; }
.block-row__details {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
}
.block-row__details .text-input { flex: 1; min-width: 0; width: 100%; }
.block-row__details .select-input { flex-shrink: 0; }
.copy-row { display: flex; gap: 8px; align-items: center; margin-bottom: 16px; flex-wrap: wrap; font-size: 0.85rem; color: var(--ink-dim); }
.copy-row svg { color: var(--accent); flex-shrink: 0; }

/* scrollbars */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: var(--bg); border-radius: 3px; }
::-webkit-scrollbar-thumb { background: var(--line); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: var(--ink-dim); }
* { scrollbar-width: thin; scrollbar-color: var(--line) var(--bg); }

/* goals */
.goal-card { margin-bottom: 12px; }
.goal-card__top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.goal-card__name { font-family: 'Space Grotesk', sans-serif; font-weight: 600; }
.goal-card__amounts { font-family: 'IBM Plex Mono', monospace; font-size: 0.78rem; color: var(--ink-dim); }
.progress-bar { height: 8px; background: var(--surface-2); border-radius: 4px; overflow: hidden; margin: 8px 0; }
.progress-bar__fill { height: 100%; background: var(--accent-3); border-radius: 4px; transition: width 0.3s ease; }
.goal-card__inputs { display: flex; gap: 8px; flex-wrap: wrap; }
.goal-card__inputs label { font-size: 0.75rem; color: var(--ink-dim); display: flex; flex-direction: column; gap: 4px; }
.goal-card__inputs input { width: 100px; }
.field-label { display: flex; flex-direction: column; gap: 4px; font-size: 0.8rem; color: var(--ink-dim); max-width: 180px; }

/* courses */
.group-title {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--accent-2);
  margin: 18px 0 6px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  cursor: pointer;
}
.course-group { margin-bottom: 4px; }
.course-group summary::-webkit-details-marker { color: var(--accent-2); }
.course-row { padding: 10px 0; border-bottom: 1px solid var(--line); }
.course-row:last-child { border-bottom: none; }
.course-row__top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.course-row__title { font-size: 0.9rem; font-weight: 500; }
.course-row__author { font-size: 0.75rem; color: var(--ink-dim); margin-top: 2px; }
.course-row__progress { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.course-row__progress input[type=range] { flex: 1; accent-color: var(--accent); }
.course-row__pct { font-family: 'IBM Plex Mono', monospace; font-size: 0.75rem; color: var(--ink-dim); width: 36px; text-align: right; }

/* habit management */
.habit-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line); }
.habit-row:last-child { border-bottom: none; }
.habit-row__icon { width: 22px; text-align: center; flex-shrink: 0; }

/* habit table */
.habit-table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
.habit-table th, .habit-table td { padding: 6px 8px; text-align: center; border-bottom: 1px solid var(--line); }
.habit-table th { color: var(--ink-dim); font-family: 'IBM Plex Mono', monospace; font-weight: 500; }
.habit-table__name { text-align: left !important; white-space: nowrap; }

/* exercises */
.exercise-row { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.exercise-row:last-child { border-bottom: none; }

/* finance */
.balance-card { display: flex; gap: 20px; flex-wrap: wrap; font-size: 0.9rem; }
.transaction-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 0.85rem; }
.transaction-row:last-child { border-bottom: none; }
.transaction-row__date { font-family: 'IBM Plex Mono', monospace; color: var(--ink-dim); font-size: 0.75rem; flex-shrink: 0; }
.transaction-row__amount { font-family: 'IBM Plex Mono', monospace; font-weight: 500; flex-shrink: 0; }
.transaction-row__amount--in { color: var(--accent-2); }
.transaction-row__amount--out { color: var(--accent); }

/* footer */
.data-footer { display: flex; gap: 10px; justify-content: center; margin-top: 32px; padding-top: 16px; border-top: 1px solid var(--line); flex-wrap: wrap; }
.footer-note { text-align: center; font-size: 0.75rem; color: var(--ink-dim); margin-top: 8px; }
.storage-note { text-align: center; font-size: 0.72rem; color: var(--ink-dim); margin-top: 4px; }
.storage-note--warn { color: var(--accent-3); }

/* search */
.search-row { position: relative; margin-bottom: 16px; }
.search-row svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--ink-dim); pointer-events: none; }
.search-input { width: 100%; padding-left: 36px; }

/* mini week nav (Hoy tab) */
.mini-week { display: flex; gap: 6px; margin-bottom: 8px; }
.mini-week__day {
  flex: 1;
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 8px 4px;
  cursor: pointer;
  color: var(--ink-dim);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 0.7rem;
}
.mini-week__day--today { border-color: var(--accent); color: var(--ink); }
.mini-week__day--selected { background: var(--surface-2); color: var(--ink); }
.mini-week__dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent-2); margin-top: 2px; }
.mini-week__dot--empty { background: var(--line); }

/* next-block badge */
.next-up { font-family: 'IBM Plex Mono', monospace; font-size: 0.75rem; color: var(--accent-3); margin: -4px 0 10px; display: flex; align-items: center; gap: 4px; }

/* frame edit */
.frame { position: relative; }
.frame__edit-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  background: rgba(21,19,15,0.6);
  border: none;
  color: var(--ink-dim);
  border-radius: 6px;
  padding: 4px;
  cursor: pointer;
  display: flex;
  z-index: 2;
}
.frame__edit-btn:hover { color: var(--ink); background: rgba(21,19,15,0.9); }
.frame-edit-card { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.frame-edit-card .block-row__times { display: flex; gap: 6px; align-items: center; }
.frame-edit-card .time-input { width: 90px; }

/* templates */
.template-row { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.template-row:last-child { border-bottom: none; }
.template-row__name { flex: 1; font-weight: 500; }

/* course link */
.task-course-tag {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 0.68rem;
  color: var(--accent-2);
  background: rgba(95,201,184,0.12);
  border-radius: 6px;
  padding: 3px 7px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

/* monthly table */
.month-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.month-nav__title { font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 1.1rem; }
.month-table-wrap { overflow-x: auto; }
.month-table { border-collapse: collapse; font-size: 0.75rem; min-width: 100%; }
.month-table th {
  font-family: 'IBM Plex Mono', monospace;
  font-weight: 500;
  color: var(--ink-dim);
  padding: 6px 8px;
  text-align: center;
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
  position: sticky;
  top: 0;
  background: var(--surface);
}
.month-table td {
  padding: 4px 6px;
  text-align: center;
  border-bottom: 1px solid rgba(58,53,44,0.5);
  vertical-align: middle;
}
.month-table__day-col {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 0.72rem;
  color: var(--ink-dim);
  text-align: left !important;
  white-space: nowrap;
  padding-right: 10px;
  position: sticky;
  left: 0;
  background: var(--surface);
}
.month-table__day-col--today { color: var(--accent); font-weight: 700; }
.mood-cell {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 0.1s;
}
.mood-cell:hover { transform: scale(1.15); }
.mood-cell--empty { border: 1px dashed var(--line); font-size: 0.7rem; color: var(--ink-dim); }
.habit-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
}
.habit-dot--done { background: var(--accent-2); }
.habit-dot--miss { background: var(--line); }
.habit-dot--future { background: transparent; border: 1px dashed var(--line); }
.month-legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 0.75rem; color: var(--ink-dim); margin-top: 12px; align-items: center; }
.month-legend__item { display: flex; align-items: center; gap: 5px; }

.loading { display: flex; align-items: center; justify-content: center; height: 100vh; font-family: 'IBM Plex Mono', monospace; color: var(--ink-dim); }

@media (max-width: 560px) {
  .block-row .select-input { width: 100%; }
  .frame { flex-basis: 80vw; }
  .header__title { font-size: 1.25rem; }
  .mood-btn { min-width: 60px; font-size: 0.65rem; }
}
`;

/* ---------------------------------------------------------------- */
/* small shared components                                           */
/* ---------------------------------------------------------------- */

function FilmFrame({ block, isCurrent, onEdit }) {
  const color = block.color || TYPE_COLORS[block.type] || TYPE_COLORS.rutina;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(block);

  useEffect(() => { setDraft(block); }, [block]);

  if (editing) {
    return (
      <div className="frame" style={{ '--type-color': color, flexBasis: 240 }}>
        <div className="frame-edit-card">
          <div className="block-row__times">
            <input className="time-input" type="time" value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })} />
            <span style={{ color: 'var(--ink-dim)', fontSize: '0.8rem' }}>→</span>
            <input className="time-input" type="time" value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })} />
          </div>
          <input className="text-input" value={draft.label} onChange={e => setDraft({ ...draft, label: e.target.value })} />
          <select className="select-input" value={draft.type} onChange={e => setDraft({ ...draft, type: e.target.value })}>
            {Object.keys(TYPE_LABELS).map(t => (<option key={t} value={t}>{TYPE_LABELS[t]}</option>))}
          </select>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn" style={{ flex: 1 }} onClick={() => { onEdit(draft); setEditing(false); }}>Guardar</button>
            <button className="btn btn--ghost" onClick={() => setEditing(false)}>Cancelar</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`frame ${isCurrent ? 'frame--current' : ''}`} style={{ '--type-color': color }}>
      <button className="frame__edit-btn" onClick={() => setEditing(true)} title="Editar bloque"><Pencil size={13} /></button>
      <div className="frame__sprockets" />
      <div className="frame__body">
        <div className="frame__time">{block.start}–{block.end}</div>
        <div className="frame__label">{block.emoji ? `${block.emoji} ` : ''}{block.label}</div>
        <div className="frame__type">{TYPE_LABELS[block.type] || block.type}</div>
      </div>
      <div className="frame__sprockets" />
    </div>
  );
}

function HabitChip({ habit, done, streak, onToggle }) {
  const Icon = habit.icon && HABIT_ICONS[habit.icon] ? HABIT_ICONS[habit.icon] : null;
  return (
    <button className={`habit-chip ${done ? 'habit-chip--done' : ''}`} onClick={onToggle}>
      {Icon ? <Icon size={20} /> : <span className="habit-chip__emoji">{habit.emoji || '⭐'}</span>}
      <div>
        <div className="habit-chip__name">{habit.name}</div>
        {streak > 0 && <div className="habit-chip__streak">🔥 {streak} día{streak === 1 ? '' : 's'}</div>}
      </div>
    </button>
  );
}

function Header({ now }) {
  const dateStr = now.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const timeStr = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  return (
    <div className="header">
      <div>
        <div className="header__title"><Clapperboard size={22} /> Bitácora</div>
        <div className="header__date">{dateStr.charAt(0).toUpperCase() + dateStr.slice(1)}</div>
      </div>
      <div className="header__rec"><span className="header__dot" /> REC {timeStr}</div>
    </div>
  );
}

function Nav({ tab, setTab }) {
  return (
    <div className="nav">
      {TABS.map(t => {
        const Icon = t.icon;
        return (
          <button key={t.id} className={`nav__btn ${tab === t.id ? 'nav__btn--active' : ''}`} onClick={() => setTab(t.id)}>
            <Icon size={16} /> {t.label}
          </button>
        );
      })}
    </div>
  );
}

function AlertBanner({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="alert-banner">
      <Bell size={16} />
      <span>{message}</span>
      <button className="icon-btn" onClick={onClose}><X size={16} /></button>
    </div>
  );
}

function DataFooter({ onExport, onImport, sizeKB, sizeWarn }) {
  const fileRef = useRef(null);
  return (
    <div style={{ marginTop: 32, borderTop: '1px solid var(--line)', paddingTop: 20 }}>
      <div className="section-title">Mis datos</div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ fontSize: '0.85rem', color: 'var(--ink-dim)', margin: 0 }}>
          Toda tu Bitácora — horarios, hábitos, pendientes, metas, finanzas, frases y recordatorios — se guarda aquí en este dispositivo. Exporta para hacer un respaldo o para instalarlo en otro dispositivo.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={onExport} style={{ flex: 1, justifyContent: 'center' }}>
            <Download size={15} /> Exportar toda la Bitácora
          </button>
          <button className="btn btn--ghost" onClick={() => fileRef.current && fileRef.current.click()} style={{ flex: 1, justifyContent: 'center' }}>
            <Upload size={15} /> Importar / Restaurar Bitácora
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          style={{ display: 'none' }}
          onChange={e => {
            if (e.target.files && e.target.files[0]) onImport(e.target.files[0]);
            e.target.value = '';
          }}
        />
        <div style={{ fontSize: '0.72rem', color: sizeWarn ? 'var(--accent-3)' : 'var(--ink-dim)', display: 'flex', alignItems: 'center', gap: 4 }}>
          {sizeWarn && <AlertTriangle size={11} />}
          Almacenamiento local: ~{sizeKB} KB{sizeWarn ? ' — considera exportar y limpiar datos antiguos.' : ''}
        </div>
      </div>
    </div>
  );
}

function TimerWidget() {
  const [minutes, setMinutes] = useState(20);
  const [seconds, setSeconds] = useState(0);
  const [remaining, setRemaining] = useState(20 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    if (remaining <= 0) { setRunning(false); playBeep(); return; }
    const t = setTimeout(() => setRemaining(r => r - 1), 1000);
    return () => clearTimeout(t);
  }, [running, remaining]);

  const mm = Math.floor(Math.max(0, remaining) / 60);
  const ss = Math.max(0, remaining) % 60;

  const start = () => {
    if (remaining <= 0) setRemaining(minutes * 60 + Number(seconds || 0));
    setRunning(true);
  };
  const reset = () => { setRunning(false); setRemaining(minutes * 60 + Number(seconds || 0)); };

  return (
    <div className="card timer-card">
      <div className="timer-display">{pad(mm)}:{pad(ss)}</div>
      <div className="timer-controls">
        <label>Min
          <input className="num-input" type="number" min="0" value={minutes} onChange={e => { const v = Number(e.target.value) || 0; setMinutes(v); if (!running) setRemaining(v * 60 + seconds); }} />
        </label>
        <label>Seg
          <input className="num-input" type="number" min="0" max="59" value={seconds} onChange={e => { const v = Number(e.target.value) || 0; setSeconds(v); if (!running) setRemaining(minutes * 60 + v); }} />
        </label>
        {!running
          ? <button className="btn" onClick={start}>Iniciar</button>
          : <button className="btn btn--ghost" onClick={() => setRunning(false)}>Pausar</button>}
        <button className="btn btn--ghost" onClick={reset}>Reiniciar</button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* tabs                                                              */
/* ---------------------------------------------------------------- */

function HoyTab({ data, now, actions, goToSemana }) {
  const todayIdx = jsDayToIndex(now.getDay());
  const [selectedIdx, setSelectedIdx] = useState(todayIdx);
  const dayIdx = selectedIdx;
  const dayKey = DAYS[dayIdx];
  const isViewingToday = dayIdx === todayIdx;
  const blocks = data.schedule[dayKey] || [];
  const curMin = now.getHours() * 60 + now.getMinutes();
  const tKey = todayKey(now);
  const todaysLog = data.habitLog[tKey] || {};
  const today = data.dailyLog[tKey] || {};
  const quote = data.quotes.length ? data.quotes[dayOfYear(now) % data.quotes.length] : '';

  const diarios = data.tasks.filter(t => t.category === 'diario' && !(data.taskLog[t.id] && data.taskLog[t.id][getPeriodKey('diario', now)]));
  const generales = [...data.tasks]
    .filter(t => t.category === 'general' && !t.done)
    .sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0));
  const preview = [...diarios, ...generales].slice(0, 4);

  const days7 = last7Days(now).map(d => ({ date: d, score: getDayScore(data, d) }));
  const streak = getOverallStreak(data, now);

  // figure out which block is "next" relative to right now (only meaningful for today)
  let nextBlock = null;
  let minsUntilNext = null;
  if (isViewingToday) {
    for (const b of blocks) {
      const start = timeToMin(b.start);
      if (start > curMin) {
        if (nextBlock === null || start < timeToMin(nextBlock.start)) {
          nextBlock = b;
          minsUntilNext = start - curMin;
        }
      }
    }
  }

  return (
    <div>
      <div className="stats-row">
        <div className="streak-badge">🔥 {streak} día{streak === 1 ? '' : 's'} de racha</div>
        <div className="chart">
          {days7.map((d, i) => (
            <div className="chart__bar" key={i} title={`${Math.round(d.score * 100)}%`}>
              <div className="chart__bar-fill" style={{ height: `${Math.max(4, d.score * 100)}%` }} />
              <div className="chart__label">{DAY_SHORT[jsDayToIndex(d.date.getDay())]}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="section-title">Tu semana</div>
      <div className="mini-week">
        {DAYS.map((dk, i) => {
          const score = i <= todayIdx || i === todayIdx ? getDayScore(data, (() => { const d = new Date(now); d.setDate(d.getDate() - (todayIdx - i)); return d; })()) : 0;
          const hasLog = i <= todayIdx;
          return (
            <button
              key={dk}
              className={`mini-week__day ${i === todayIdx ? 'mini-week__day--today' : ''} ${i === selectedIdx ? 'mini-week__day--selected' : ''}`}
              onClick={() => setSelectedIdx(i)}
            >
              <span>{DAY_SHORT[i]}</span>
              <span className={`mini-week__dot ${hasLog && score > 0 ? '' : 'mini-week__dot--empty'}`} />
            </button>
          );
        })}
      </div>

      <div className="section-title">{DAY_LABELS[dayIdx]}{isViewingToday ? ' — guion del día' : ''}</div>
      {nextBlock && (
        <div className="next-up"><ChevronRight size={13} /> En {minsUntilNext} min: {nextBlock.emoji ? `${nextBlock.emoji} ` : ''}{nextBlock.label}</div>
      )}
      <div className="filmstrip">
        {blocks.map((b, i) => {
          const start = timeToMin(b.start);
          let end = timeToMin(b.end);
          if (end <= start) end += 24 * 60;
          const isCurrent = isViewingToday && curMin >= start && curMin < end;
          return (
            <FilmFrame
              key={i}
              block={b}
              isCurrent={isCurrent}
              onEdit={(patch) => actions.updateBlock(dayKey, i, patch)}
            />
          );
        })}
      </div>
      <div style={{ marginTop: -4, marginBottom: 16 }}>
        <button className="btn btn--ghost" onClick={goToSemana}><CalendarDays size={14} /> Ver semana completa</button>
      </div>

      <div className="section-title">Hábitos de hoy</div>
      <div className="habits-grid">
        {data.habits.map(h => (
          <HabitChip
            key={h.id}
            habit={h}
            done={!!todaysLog[h.id]}
            streak={getStreak(data.habitLog, h.id, now)}
            onToggle={() => actions.toggleHabit(h.id)}
          />
        ))}
      </div>

      <div className="section-title">Notas del día</div>
      <div className="card">
        <div className="mood-row">
          {MOODS.map(m => (
            <button key={m.id} className={`mood-btn ${today.mood === m.id ? 'mood-btn--active' : ''}`} onClick={() => actions.setMood(m.id)}>
              <span style={{ fontSize: '1.4rem' }}>{m.emoji}</span>
              <span>{m.label}</span>
            </button>
          ))}
        </div>
        <textarea
          className="notes-textarea"
          placeholder="¿Qué pasó hoy? ¿Qué aprendiste? ¿Cómo te sentiste?"
          value={today.note || ''}
          onChange={e => actions.setNote(e.target.value)}
        />
      </div>

      <div className="section-title">Cronómetro</div>
      <TimerWidget />

      {quote && (
        <>
          <div className="section-title">Frase del día</div>
          <div className="quote-card">{quote}</div>
        </>
      )}

      <div className="section-title">Pendientes</div>
      <div className="card">
        {preview.length === 0 && <div className="empty-hint">No tienes pendientes urgentes. ✨</div>}
        {preview.map(t => {
          const isDiario = t.category === 'diario';
          const periodKey = getPeriodKey(t.category, now);
          const done = isDiario ? !!(data.taskLog[t.id] && data.taskLog[t.id][periodKey]) : t.done;
          return (
            <div className="task-row" key={t.id}>
              <button className={`task-checkbox ${done ? 'task-checkbox--done' : ''}`} onClick={() => actions.toggleTask(t.id, now)}>
                {done && <CheckCircle2 size={14} />}
              </button>
              <span className="task-text" style={{ padding: '4px 0' }}>{t.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SemanaTab({ data, actions }) {
  const [copySource, setCopySource] = useState('lunes');
  const weekdayKeys = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'];

  return (
    <div>
      <div className="copy-row">
        <Copy size={14} />
        <span>Copiar horario de</span>
        <select className="select-input" value={copySource} onChange={e => setCopySource(e.target.value)}>
          {DAYS.map((d, i) => (<option key={d} value={d}>{DAY_LABELS[i]}</option>))}
        </select>
        <span>a Lun–Vie</span>
        <button className="btn btn--ghost" onClick={() => actions.copySchedule(copySource, weekdayKeys)}>Aplicar</button>
      </div>

      <div className="week-grid">
        {DAYS.map((dayKey, i) => (
          <div className="card day-card" key={dayKey}>
            <div className="day-card__header">
              <div className="day-card__title">{DAY_LABELS[i]}</div>
            </div>
            {data.schedule[dayKey].map((b, idx) => (
              <div className="block-row" key={idx} style={{ borderLeft: `3px solid ${b.color || TYPE_COLORS[b.type] || TYPE_COLORS.rutina}`, paddingLeft: 8 }}>
                <div className="block-row__times">
                  <input className="time-input" type="time" value={b.start} onChange={e => actions.updateBlock(dayKey, idx, { start: e.target.value })} />
                  <span style={{ color: 'var(--ink-dim)', fontSize: '0.8rem' }}>→</span>
                  <input className="time-input" type="time" value={b.end} onChange={e => actions.updateBlock(dayKey, idx, { end: e.target.value })} />
                  <input
                    type="color"
                    value={b.color || TYPE_COLORS[b.type] || '#3A352C'}
                    onChange={e => actions.updateBlock(dayKey, idx, { color: e.target.value })}
                    title="Color del bloque"
                    style={{ width: 28, height: 28, padding: 2, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface-2)', cursor: 'pointer', flexShrink: 0 }}
                  />
                  <button className="icon-btn" onClick={() => actions.deleteBlock(dayKey, idx)}><X size={16} /></button>
                </div>
                <div className="block-row__details">
                  <input className="text-input" value={b.label} onChange={e => actions.updateBlock(dayKey, idx, { label: e.target.value })} />
                  <select className="select-input" value={b.type} onChange={e => actions.updateBlock(dayKey, idx, { type: e.target.value })}>
                    {Object.keys(TYPE_LABELS).map(t => (<option key={t} value={t}>{TYPE_LABELS[t]}</option>))}
                  </select>
                </div>
              </div>
            ))}
            <div className="add-row">
              <button className="btn btn--ghost" onClick={() => actions.addBlock(dayKey)}><Plus size={14} /> Agregar bloque</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PlantillasTab({ data, actions }) {
  const [newName, setNewName] = useState('');

  const submit = () => {
    if (!newName.trim()) return;
    actions.saveTemplate(newName.trim());
    setNewName('');
  };

  return (
    <div>
      <div className="section-title">Plantillas de semana</div>
      <p className="empty-hint" style={{ marginBottom: 12 }}>
        Guarda tu horario actual (los 7 días) como plantilla — por ejemplo "Con box" o "Sin box" — y cámbiate entre versiones con un clic en vez de editar bloque por bloque.
      </p>
      <div className="card">
        {data.templates.length === 0 && <div className="empty-hint">Aún no tienes plantillas guardadas.</div>}
        {data.templates.map(t => (
          <div className="template-row" key={t.id}>
            <span className="template-row__name">{t.name}</span>
            <button className="btn btn--ghost" onClick={() => actions.applyTemplate(t.id)}>Aplicar</button>
            <button className="icon-btn" onClick={() => actions.deleteTemplate(t.id)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
      <div className="add-row">
        <input className="text-input" placeholder="Nombre de la plantilla (ej. 'Con box')…" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} />
        <button className="btn" onClick={submit}><Save size={14} /> Guardar horario actual</button>
      </div>
    </div>
  );
}

function HabitosTab({ data, actions }) {
  const [newHabit, setNewHabit] = useState('');
  const [newEmoji, setNewEmoji] = useState('⭐');
  const [newEx, setNewEx] = useState({ name: '', sets: '', reps: '' });

  const tKey = todayKey();
  const exLog = data.exerciseLog[tKey] || {};
  const days7 = last7Days();

  const submitHabit = () => {
    if (!newHabit.trim()) return;
    actions.addHabit(newHabit.trim(), newEmoji.trim() || '⭐');
    setNewHabit(''); setNewEmoji('⭐');
  };

  const submitExercise = () => {
    if (!newEx.name.trim()) return;
    actions.addExercise(newEx);
    setNewEx({ name: '', sets: '', reps: '' });
  };

  return (
    <div>
      <div className="section-title">Tus hábitos</div>
      <div className="card">
        {data.habits.map(h => {
          const Icon = h.icon && HABIT_ICONS[h.icon] ? HABIT_ICONS[h.icon] : null;
          return (
            <div className="habit-row" key={h.id}>
              <span className="habit-row__icon">{Icon ? <Icon size={18} /> : (h.emoji || '⭐')}</span>
              <input className="text-input" value={h.name} onChange={e => actions.updateHabit(h.id, { name: e.target.value })} />
              <button className="icon-btn" onClick={() => actions.deleteHabit(h.id)}><Trash2 size={16} /></button>
            </div>
          );
        })}
      </div>
      <div className="add-row">
        <input className="text-input" placeholder="Nuevo hábito…" value={newHabit} onChange={e => setNewHabit(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submitHabit(); }} />
        <button className="btn" onClick={submitHabit}><Plus size={14} /> Agregar</button>
      </div>

      <div className="section-title">Últimos 7 días</div>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="habit-table">
          <thead>
            <tr>
              <th></th>
              {days7.map((d, i) => <th key={i}>{DAY_SHORT[jsDayToIndex(d.getDay())]}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.habits.map(h => (
              <tr key={h.id}>
                <td className="habit-table__name">{h.name}</td>
                {days7.map((d, i) => {
                  const log = data.habitLog[todayKey(d)];
                  const done = log && log[h.id];
                  return <td key={i}>{done ? '✓' : '·'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section-title">Rutina de ejercicio</div>
      <div className="card">
        {data.exercises.length === 0 && <div className="empty-hint">Agrega tus ejercicios abajo.</div>}
        {data.exercises.map(ex => (
          <div className="exercise-row" key={ex.id}>
            <button className={`task-checkbox ${exLog[ex.id] ? 'task-checkbox--done' : ''}`} onClick={() => actions.toggleExercise(ex.id)}>
              {exLog[ex.id] && <CheckCircle2 size={14} />}
            </button>
            <div style={{ flex: 1 }}>
              <div>{ex.name}</div>
              <div className="course-row__author">{ex.sets} series · {ex.reps}</div>
            </div>
            <button className="icon-btn" onClick={() => actions.deleteExercise(ex.id)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
      <div className="add-row" style={{ flexWrap: 'wrap' }}>
        <input className="text-input" placeholder="Ejercicio…" value={newEx.name} onChange={e => setNewEx({ ...newEx, name: e.target.value })} />
        <input className="num-input" placeholder="Series" style={{ width: 80 }} value={newEx.sets} onChange={e => setNewEx({ ...newEx, sets: e.target.value })} />
        <input className="text-input" placeholder="Repeticiones" style={{ maxWidth: 120 }} value={newEx.reps} onChange={e => setNewEx({ ...newEx, reps: e.target.value })} />
        <button className="btn" onClick={submitExercise}><Plus size={14} /> Agregar</button>
      </div>
    </div>
  );
}

const MOOD_COLORS = {
  mal: '#C0392B',
  regular: '#8A8377',
  bien: '#5FC9B8',
  excelente: '#F2C14E',
};

function MesTab({ data, now }) {
  const [viewDate, setViewDate] = useState(new Date(now.getFullYear(), now.getMonth(), 1));

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthName = viewDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = todayKey(now);

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const d = new Date(year, month, i + 1);
    const key = todayKey(d);
    const daily = data.dailyLog[key] || {};
    const habitLog = data.habitLog[key] || {};
    const isFuture = d > now;
    return { d, key, daily, habitLog, isFuture, isToday: key === todayStr };
  });

  return (
    <div>
      <div className="month-nav">
        <button className="btn btn--ghost" onClick={prevMonth}>‹ Anterior</button>
        <div className="month-nav__title">{monthName.charAt(0).toUpperCase() + monthName.slice(1)}</div>
        <button className="btn btn--ghost" onClick={nextMonth}>Siguiente ›</button>
      </div>

      <div className="card month-table-wrap">
        <table className="month-table">
          <thead>
            <tr>
              <th>Día</th>
              <th title="Estado de ánimo">Ánimo</th>
              {data.habits.map(h => (
                <th key={h.id} title={h.name}>
                  {h.emoji || (h.icon && HABIT_ICONS[h.icon] ? '●' : '●')}
                </th>
              ))}
              <th>Nota</th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ d, key, daily, habitLog, isFuture, isToday }) => {
              const mood = daily.mood;
              const moodData = mood ? MOODS.find(m => m.id === mood) : null;
              const moodColor = mood ? MOOD_COLORS[mood] : null;
              const weekdayLabel = d.toLocaleDateString('es-MX', { weekday: 'short' });
              const note = daily.note || '';

              return (
                <tr key={key}>
                  <td className={`month-table__day-col ${isToday ? 'month-table__day-col--today' : ''}`}>
                    {pad(d.getDate())} <span style={{ opacity: 0.6 }}>{weekdayLabel}</span>
                  </td>
                  <td>
                    {isFuture ? (
                      <div className="mood-cell mood-cell--empty">·</div>
                    ) : moodData ? (
                      <div
                        className="mood-cell"
                        style={{ background: moodColor + '33', border: `1px solid ${moodColor}` }}
                        title={moodData.label}
                      >
                        {moodData.emoji}
                      </div>
                    ) : (
                      <div className="mood-cell mood-cell--empty">–</div>
                    )}
                  </td>
                  {data.habits.map(h => {
                    const done = !!(habitLog[h.id]);
                    return (
                      <td key={h.id}>
                        <div className={`habit-dot ${isFuture ? 'habit-dot--future' : done ? 'habit-dot--done' : 'habit-dot--miss'}`} />
                      </td>
                    );
                  })}
                  <td style={{ maxWidth: 160, textAlign: 'left', color: 'var(--ink-dim)', fontSize: '0.72rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {note || ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="month-legend">
        <div className="month-legend__item">
          {MOODS.map(m => (
            <span key={m.id} style={{ marginRight: 8, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: MOOD_COLORS[m.id], display: 'inline-block' }} />
              {m.label}
            </span>
          ))}
        </div>
        <div className="month-legend__item">
          <div className="habit-dot habit-dot--done" style={{ display: 'inline-block', marginRight: 4 }} /> Hábito cumplido
        </div>
        <div className="month-legend__item">
          <div className="habit-dot habit-dot--miss" style={{ display: 'inline-block', marginRight: 4 }} /> No cumplido
        </div>
      </div>

      <div className="section-title">Resumen del mes</div>
      <div className="card">
        {data.habits.map(h => {
          const total = days.filter(({ isFuture }) => !isFuture).length;
          const done = days.filter(({ habitLog, isFuture }) => !isFuture && habitLog[h.id]).length;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          return (
            <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <span style={{ width: 24, textAlign: 'center' }}>{h.emoji || '●'}</span>
              <span style={{ flex: 1, fontSize: '0.85rem' }}>{h.name}</span>
              <div style={{ width: 120, background: 'var(--surface-2)', borderRadius: 4, height: 6, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent-2)', borderRadius: 4 }} />
              </div>
              <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: '0.75rem', color: 'var(--ink-dim)', width: 48, textAlign: 'right' }}>{done}/{total}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PendientesTab({ data, now, actions }) {
  const [newTask, setNewTask] = useState('');
  const [newCategory, setNewCategory] = useState('general');
  const [query, setQuery] = useState('');

  const submit = () => { actions.addTask(newTask, newCategory); setNewTask(''); };

  const matches = (t) => !query.trim() || t.text.toLowerCase().includes(query.trim().toLowerCase());
  const courseById = (id) => data.courses.find(c => c.id === id);

  return (
    <div>
      <div className="search-row">
        <Search size={15} />
        <input className="text-input search-input" placeholder="Buscar pendiente…" value={query} onChange={e => setQuery(e.target.value)} />
      </div>

      {TASK_CATEGORIES.map(cat => {
        const items = data.tasks.filter(t => t.category === cat.id && matches(t));
        if (query.trim() && items.length === 0) return null;
        return (
          <div key={cat.id}>
            <div className="section-title">{cat.label}</div>
            <div className="card">
              {items.length === 0 && <div className="empty-hint">Sin pendientes {cat.label.toLowerCase()}.</div>}
              {items.map(t => {
                const periodKey = getPeriodKey(t.category, now);
                const done = t.category === 'general' ? t.done : !!(data.taskLog[t.id] && data.taskLog[t.id][periodKey]);
                const linkedCourse = t.courseId ? courseById(t.courseId) : null;
                return (
                  <div className="task-row" key={t.id}>
                    <button className={`task-checkbox ${done ? 'task-checkbox--done' : ''}`} onClick={() => actions.toggleTask(t.id, now)}>
                      {done && <CheckCircle2 size={14} />}
                    </button>
                    <input
                      className={`task-text ${done ? 'task-text--done' : ''}`}
                      value={t.text}
                      onChange={e => actions.updateTaskText(t.id, e.target.value)}
                    />
                    {linkedCourse && (
                      <span className="task-course-tag" title={linkedCourse.title}>
                        <Link2 size={11} /> {linkedCourse.title.length > 22 ? linkedCourse.title.slice(0, 22) + '…' : linkedCourse.title}
                      </span>
                    )}
                    <select className="select-input" value={t.courseId || ''} onChange={e => actions.updateTaskCourse(t.id, e.target.value || null)} title="Vincular a curso">
                      <option value="">Sin curso</option>
                      {data.courses.map(c => (<option key={c.id} value={c.id}>{c.title}</option>))}
                    </select>
                    <select className="select-input" value={t.category} onChange={e => actions.updateTaskCategory(t.id, e.target.value)}>
                      {TASK_CATEGORIES.map(c => (<option key={c.id} value={c.id}>{c.label}</option>))}
                    </select>
                    <button className={`icon-btn ${t.important ? 'icon-btn--active' : ''}`} onClick={() => actions.toggleTaskImportant(t.id)}>
                      <Star size={16} fill={t.important ? 'currentColor' : 'none'} />
                    </button>
                    <button className="icon-btn" onClick={() => actions.deleteTask(t.id)}><Trash2 size={16} /></button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="add-row" style={{ flexWrap: 'wrap' }}>
        <input className="text-input" placeholder="Nuevo pendiente…" value={newTask} onChange={e => setNewTask(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} />
        <select className="select-input" value={newCategory} onChange={e => setNewCategory(e.target.value)}>
          {TASK_CATEGORIES.map(c => (<option key={c.id} value={c.id}>{c.label}</option>))}
        </select>
        <button className="btn" onClick={submit}><Plus size={14} /> Agregar</button>
      </div>
    </div>
  );
}

function RecordatoriosTab({ data, actions }) {
  const [time, setTime] = useState('08:00');
  const [label, setLabel] = useState('');
  const [days, setDays] = useState([]);
  const [permStatus, setPermStatus] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const toggleDay = (i) => setDays(d => d.includes(i) ? d.filter(x => x !== i) : [...d, i]);

  const submit = () => {
    if (!label.trim()) return;
    actions.addAlarm({ time, label: label.trim(), days, enabled: true });
    setLabel(''); setDays([]);
  };

  const enableNotifications = async () => {
    const result = await requestNotificationPermission();
    setPermStatus(result);
  };

  return (
    <div>
      <div className="section-title">Recordatorios</div>

      {permStatus !== 'granted' && permStatus !== 'unsupported' && (
        <div className="card" style={{ marginBottom: 16, borderColor: 'var(--accent)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Bell size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <div style={{ flex: 1, fontSize: '0.85rem' }}>
              {permStatus === 'denied'
                ? 'Bloqueaste las notificaciones. Actívalas desde la configuración del navegador/app para recibir avisos aunque la app esté en segundo plano.'
                : 'Activa las notificaciones para que tus recordatorios suenen aunque tengas la app cerrada o el cel bloqueado.'}
            </div>
            {permStatus !== 'denied' && <button className="btn" onClick={enableNotifications}>Activar</button>}
          </div>
        </div>
      )}
      {permStatus === 'unsupported' && (
        <p className="empty-hint" style={{ marginBottom: 12 }}>
          Este navegador no soporta notificaciones del sistema — los recordatorios sonarán mientras tengas la app abierta.
        </p>
      )}
      {permStatus === 'granted' && (
        <p className="empty-hint" style={{ marginBottom: 12 }}>
          Notificaciones activadas ✓ — tus recordatorios sonarán y avisarán aunque la app esté en segundo plano.
        </p>
      )}
      <div className="card">
        {data.alarms.length === 0 && <div className="empty-hint">Aún no tienes recordatorios.</div>}
        {data.alarms.map(a => (
          <div className="alarm-row" key={a.id}>
            <input className="time-input" type="time" value={a.time} onChange={e => actions.updateAlarm(a.id, { time: e.target.value })} />
            <input className="text-input" value={a.label} onChange={e => actions.updateAlarm(a.id, { label: e.target.value })} />
            <div className="day-chips">
              {DAY_SHORT.map((d, i) => (
                <button
                  key={i}
                  className={`day-chip ${a.days.includes(i) ? 'day-chip--active' : ''}`}
                  onClick={() => actions.updateAlarm(a.id, { days: a.days.includes(i) ? a.days.filter(x => x !== i) : [...a.days, i] })}
                >{d}</button>
              ))}
            </div>
            <button className={`icon-btn ${a.enabled ? 'icon-btn--active' : ''}`} onClick={() => actions.updateAlarm(a.id, { enabled: !a.enabled })} title={a.enabled ? 'Activado' : 'Desactivado'}>
              <Bell size={16} />
            </button>
            <button className="icon-btn" onClick={() => actions.deleteAlarm(a.id)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>

      <div className="section-title">Nuevo recordatorio</div>
      <div className="card">
        <div className="add-row" style={{ flexWrap: 'wrap', marginTop: 0 }}>
          <input className="time-input" type="time" value={time} onChange={e => setTime(e.target.value)} />
          <input className="text-input" placeholder="¿Qué hay que hacer?" value={label} onChange={e => setLabel(e.target.value)} />
        </div>
        <div className="day-chips" style={{ marginTop: 10 }}>
          {DAY_SHORT.map((d, i) => (
            <button key={i} className={`day-chip ${days.includes(i) ? 'day-chip--active' : ''}`} onClick={() => toggleDay(i)}>{d}</button>
          ))}
        </div>
        <div style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--ink-dim)' }}>Sin días marcados = todos los días</div>
        <div className="add-row">
          <button className="btn" onClick={submit}><Plus size={14} /> Agregar recordatorio</button>
        </div>
      </div>
    </div>
  );
}

function CourseRow({ c, actions }) {
  return (
    <div className="course-row">
      <div className="course-row__top">
        <div>
          <div className="course-row__title">{c.priority && '★ '}{c.title}</div>
          <div className="course-row__author">{c.author}</div>
        </div>
        <button
          className={`icon-btn ${c.active ? 'icon-btn--active' : ''}`}
          onClick={() => actions.updateCourse(c.id, { active: !c.active })}
          title={c.active ? 'Quitar de "en curso"' : 'Marcar como "en curso"'}
        >
          <Bookmark size={16} fill={c.active ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="course-row__progress">
        <input type="range" min="0" max="100" step="5" value={c.progress} onChange={e => actions.updateCourse(c.id, { progress: Number(e.target.value) })} />
        <span className="course-row__pct">{c.progress}%</span>
      </div>
    </div>
  );
}

function AddGoalRow({ onAdd }) {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const submit = () => {
    if (!name.trim() || !target) return;
    onAdd({ name: name.trim(), target: Number(target), saved: 0 });
    setName(''); setTarget('');
  };
  return (
    <div className="add-row" style={{ flexWrap: 'wrap', marginTop: 4 }}>
      <input className="text-input" placeholder="Nueva meta (ej. Viaje a Japón)…" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} />
      <input className="num-input" type="number" placeholder="Monto objetivo" style={{ width: 140 }} value={target} onChange={e => setTarget(e.target.value)} />
      <button className="btn" onClick={submit}><Plus size={14} /> Agregar meta</button>
    </div>
  );
}

function MetasTab({ data, actions }) {
  const grouped = groupBy(data.courses, 'group');
  const activeCourses = data.courses.filter(c => c.active);

  const monthKey = getMonthKey(new Date());
  const monthTx = data.transactions.filter(tx => tx.date.startsWith(monthKey));
  const ingresos = monthTx.filter(t => t.type === 'ingreso').reduce((s, t) => s + t.amount, 0);
  const gastos = monthTx.filter(t => t.type === 'gasto').reduce((s, t) => s + t.amount, 0);
  const balance = ingresos - gastos;

  const [tx, setTx] = useState({ type: 'gasto', category: '', amount: '', note: '' });

  const submitTx = () => {
    const amount = Number(tx.amount);
    if (!amount) return;
    actions.addTransaction({ type: tx.type, category: tx.category || 'Sin categoría', amount, note: tx.note, date: todayKey() });
    setTx({ type: 'gasto', category: '', amount: '', note: '' });
  };

  const registrarIngresoSemanal = () => {
    actions.addTransaction({ type: 'ingreso', category: 'Sueldo', amount: data.weeklyIncome, note: 'Ingreso semanal', date: todayKey() });
  };

  return (
    <div>
      <div className="section-title">Ahorro</div>
      <div className="card" style={{ marginBottom: 16 }}>
        <label className="field-label">
          Ingreso semanal
          <input className="num-input" type="number" value={data.weeklyIncome} onChange={e => actions.setWeeklyIncome(Number(e.target.value))} />
        </label>
      </div>

      {data.goals.map(g => {
        const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
        return (
          <div className="card goal-card" key={g.id}>
            <div className="goal-card__top">
              <div className="goal-card__name">{g.name}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="goal-card__amounts">${g.saved.toLocaleString('es-MX')} / ${g.target.toLocaleString('es-MX')} ({pct}%)</div>
                <button className="icon-btn" onClick={() => actions.deleteGoal(g.id)} title="Eliminar meta"><Trash2 size={15} /></button>
              </div>
            </div>
            <div className="progress-bar"><div className="progress-bar__fill" style={{ width: `${pct}%` }} /></div>
            <div className="goal-card__inputs">
              <label>Nombre
                <input className="text-input" style={{ width: 140 }} value={g.name} onChange={e => actions.updateGoal(g.id, { name: e.target.value })} />
              </label>
              <label>Ahorrado
                <input className="num-input" type="number" value={g.saved} onChange={e => actions.updateGoal(g.id, { saved: Number(e.target.value) })} />
              </label>
              <label>Meta
                <input className="num-input" type="number" value={g.target} onChange={e => actions.updateGoal(g.id, { target: Number(e.target.value) })} />
              </label>
            </div>
          </div>
        );
      })}
      <AddGoalRow onAdd={actions.addGoal} />

      <div className="section-title">Finanzas del mes</div>
      <div className="card balance-card">
        <div>Ingresos: <strong style={{ color: 'var(--accent-2)' }}>${ingresos.toLocaleString('es-MX')}</strong></div>
        <div>Gastos: <strong style={{ color: 'var(--accent)' }}>${gastos.toLocaleString('es-MX')}</strong></div>
        <div>Balance: <strong>${balance.toLocaleString('es-MX')}</strong></div>
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        {monthTx.length === 0 && <div className="empty-hint">Sin movimientos este mes.</div>}
        {[...monthTx].reverse().map(t => (
          <div className="transaction-row" key={t.id}>
            <span className="transaction-row__date">{t.date.slice(5)}</span>
            <span className={`transaction-row__amount ${t.type === 'ingreso' ? 'transaction-row__amount--in' : 'transaction-row__amount--out'}`}>
              {t.type === 'ingreso' ? '+' : '-'}${t.amount.toLocaleString('es-MX')}
            </span>
            <span style={{ flex: 1 }}>{t.category}{t.note ? ` · ${t.note}` : ''}</span>
            <button className="icon-btn" onClick={() => actions.deleteTransaction(t.id)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
      <div className="add-row" style={{ flexWrap: 'wrap' }}>
        <select className="select-input" value={tx.type} onChange={e => setTx({ ...tx, type: e.target.value })}>
          <option value="gasto">Gasto</option>
          <option value="ingreso">Ingreso</option>
        </select>
        <input className="text-input" placeholder="Categoría" value={tx.category} onChange={e => setTx({ ...tx, category: e.target.value })} style={{ maxWidth: 140 }} />
        <input className="num-input" type="number" placeholder="Monto" value={tx.amount} onChange={e => setTx({ ...tx, amount: e.target.value })} style={{ width: 100 }} />
        <input className="text-input" placeholder="Nota (opcional)" value={tx.note} onChange={e => setTx({ ...tx, note: e.target.value })} />
        <button className="btn" onClick={submitTx}><Plus size={14} /> Registrar</button>
      </div>
      <div className="add-row">
        <button className="btn btn--ghost" onClick={registrarIngresoSemanal}>+ Registrar ingreso semanal (${data.weeklyIncome.toLocaleString('es-MX')})</button>
      </div>

      <div className="section-title">Cursos en curso</div>
      <div className="card">
        {activeCourses.length === 0 && <div className="empty-hint">Marca tus cursos activos con el ícono de marcador abajo.</div>}
        {activeCourses.map(c => <CourseRow key={c.id} c={c} actions={actions} />)}
      </div>

      <div className="section-title">Todos los cursos</div>
      {Object.entries(grouped).map(([group, courses]) => (
        <details className="course-group" key={group}>
          <summary className="group-title">{group}</summary>
          {courses.map(c => <CourseRow key={c.id} c={c} actions={actions} />)}
        </details>
      ))}
    </div>
  );
}

function FrasesTab({ data, now, actions }) {
  const [newQuote, setNewQuote] = useState('');
  const featuredIdx = data.quotes.length ? dayOfYear(now) % data.quotes.length : -1;

  const submit = () => { actions.addQuote(newQuote); setNewQuote(''); };

  return (
    <div>
      <div className="section-title">Frase del día</div>
      {featuredIdx >= 0 && <div className="quote-card" style={{ marginBottom: 16 }}>{data.quotes[featuredIdx]}</div>}

      <div className="section-title">Todas tus frases</div>
      <div className="card">
        {data.quotes.length === 0 && <div className="empty-hint">Agrega tu primera frase abajo.</div>}
        {data.quotes.map((q, i) => (
          <div className="task-row" key={i}>
            <input className="task-text" value={q} onChange={e => actions.updateQuote(i, e.target.value)} />
            <button className="icon-btn" onClick={() => actions.deleteQuote(i)}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
      <div className="add-row">
        <input className="text-input" placeholder="Nueva frase…" value={newQuote} onChange={e => setNewQuote(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} />
        <button className="btn" onClick={submit}><Plus size={14} /> Agregar</button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* app                                                               */
/* ---------------------------------------------------------------- */

export default function App() {
  const [data, setData] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('hoy');
  const [now, setNow] = useState(new Date());
  const [firedAlarms, setFiredAlarms] = useState({});
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await storage.get(STORAGE_KEY);
        if (mounted) {
          const fresh = res && res.value ? pruneOldLogs(migrateData(JSON.parse(res.value))) : defaultData();
          setData(fresh);
        }
      } catch (e) {
        if (mounted) setData(defaultData());
      } finally {
        if (mounted) setLoaded(true);
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!loaded || !data) return;
    const t = setTimeout(() => {
      storage.set(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [data, loaded]);

  // alarm checker — fires while this tab/app is open, including a real OS notification
  useEffect(() => {
    if (!data) return;
    const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const dIdx = jsDayToIndex(now.getDay());
    data.alarms.forEach(a => {
      if (!a.enabled) return;
      if (a.time !== hhmm) return;
      if (a.days && a.days.length > 0 && !a.days.includes(dIdx)) return;
      const fireKey = `${a.id}_${todayKey(now)}_${hhmm}`;
      if (firedAlarms[fireKey]) return;
      setFiredAlarms(prev => ({ ...prev, [fireKey]: true }));
      setAlert(a.label);
      playBeep();
      sendNotification('Bitácora — Recordatorio', { body: a.label, tag: `alarm-${a.id}` });
    });
  }, [now, data]);

  // schedule block notifier — fires a notification when each block of the day starts
  useEffect(() => {
    if (!data) return;
    const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const dIdx = jsDayToIndex(now.getDay());
    const dayKey = DAYS[dIdx];
    const blocks = data.schedule[dayKey] || [];
    blocks.forEach((b, idx) => {
      if (b.start !== hhmm) return;
      const fireKey = `schedule_${dayKey}_${idx}_${todayKey(now)}_${hhmm}`;
      if (firedAlarms[fireKey]) return;
      setFiredAlarms(prev => ({ ...prev, [fireKey]: true }));
      const body = `${b.start} – ${b.end}: ${b.label}`;
      setAlert(body);
      playBeep();
      sendNotification('Bitácora — Hora de: ' + b.label, {
        body: `${b.start} – ${b.end} · ${TYPE_LABELS[b.type] || b.type}`,
        tag: `schedule-${dayKey}-${idx}`,
      });
    });
  }, [now, data]);

  if (!data) {
    return (
      <div className="bitacora">
        <style>{STYLES}</style>
        <div className="loading">Cargando bitácora…</div>
      </div>
    );
  }

  /* ---- actions ---- */

  const toggleHabit = (habitId) => {
    setData(prev => {
      const key = todayKey();
      const log = { ...prev.habitLog };
      const day = { ...(log[key] || {}) };
      day[habitId] = !day[habitId];
      log[key] = day;
      return { ...prev, habitLog: log };
    });
  };

  const addHabit = (name, emoji) => {
    setData(prev => ({ ...prev, habits: [...prev.habits, { id: genId(), name, icon: null, emoji }] }));
  };
  const updateHabit = (id, patch) => {
    setData(prev => ({ ...prev, habits: prev.habits.map(h => h.id === id ? { ...h, ...patch } : h) }));
  };
  const deleteHabit = (id) => {
    setData(prev => ({ ...prev, habits: prev.habits.filter(h => h.id !== id) }));
  };

  const setMood = (mood) => {
    setData(prev => {
      const key = todayKey();
      const dailyLog = { ...prev.dailyLog };
      dailyLog[key] = { ...(dailyLog[key] || {}), mood };
      return { ...prev, dailyLog };
    });
  };
  const setNote = (note) => {
    setData(prev => {
      const key = todayKey();
      const dailyLog = { ...prev.dailyLog };
      dailyLog[key] = { ...(dailyLog[key] || {}), note };
      return { ...prev, dailyLog };
    });
  };

  const toggleTask = (id, refDate = new Date()) => {
    setData(prev => {
      const task = prev.tasks.find(t => t.id === id);
      if (!task) return prev;
      if (task.category === 'general') {
        return { ...prev, tasks: prev.tasks.map(t => t.id === id ? { ...t, done: !t.done } : t) };
      }
      const periodKey = getPeriodKey(task.category, refDate);
      const taskLog = { ...prev.taskLog };
      const entry = { ...(taskLog[id] || {}) };
      entry[periodKey] = !entry[periodKey];
      taskLog[id] = entry;
      return { ...prev, taskLog };
    });
  };
  const updateTaskText = (id, text) => {
    setData(prev => ({ ...prev, tasks: prev.tasks.map(t => t.id === id ? { ...t, text } : t) }));
  };
  const updateTaskCategory = (id, category) => {
    setData(prev => ({ ...prev, tasks: prev.tasks.map(t => t.id === id ? { ...t, category } : t) }));
  };
  const updateTaskCourse = (id, courseId) => {
    setData(prev => ({ ...prev, tasks: prev.tasks.map(t => t.id === id ? { ...t, courseId } : t) }));
  };
  const toggleTaskImportant = (id) => {
    setData(prev => ({ ...prev, tasks: prev.tasks.map(t => t.id === id ? { ...t, important: !t.important } : t) }));
  };
  const deleteTask = (id) => {
    setData(prev => ({ ...prev, tasks: prev.tasks.filter(t => t.id !== id) }));
  };
  const addTask = (text, category = 'general') => {
    if (!text.trim()) return;
    setData(prev => ({ ...prev, tasks: [...prev.tasks, { id: genId(), text: text.trim(), done: false, important: false, category }] }));
  };

  const updateBlock = (dayKey, index, patch) => {
    setData(prev => {
      const blocks = prev.schedule[dayKey].map((b, i) => i === index ? { ...b, ...patch } : b);
      return { ...prev, schedule: { ...prev.schedule, [dayKey]: blocks } };
    });
  };
  const addBlock = (dayKey) => {
    setData(prev => {
      const blocks = [...prev.schedule[dayKey], { start: '00:00', end: '00:00', label: 'Nuevo bloque', type: 'libre', color: '', emoji: '' }];
      return { ...prev, schedule: { ...prev.schedule, [dayKey]: blocks } };
    });
  };
  const deleteBlock = (dayKey, index) => {
    setData(prev => {
      const blocks = prev.schedule[dayKey].filter((_, i) => i !== index);
      return { ...prev, schedule: { ...prev.schedule, [dayKey]: blocks } };
    });
  };
  const copySchedule = (sourceDay, targetDays) => {
    setData(prev => {
      const source = prev.schedule[sourceDay].map(b => ({ ...b }));
      const newSchedule = { ...prev.schedule };
      targetDays.forEach(d => { newSchedule[d] = source.map(b => ({ ...b })); });
      return { ...prev, schedule: newSchedule };
    });
  };

  const updateGoal = (id, patch) => {
    setData(prev => ({ ...prev, goals: prev.goals.map(g => g.id === id ? { ...g, ...patch } : g) }));
  };
  const addGoal = ({ name, target, saved }) => {
    setData(prev => ({ ...prev, goals: [...prev.goals, { id: genId(), name, target, saved }] }));
  };
  const deleteGoal = (id) => {
    setData(prev => ({ ...prev, goals: prev.goals.filter(g => g.id !== id) }));
  };
  const setWeeklyIncome = (val) => {
    setData(prev => ({ ...prev, weeklyIncome: val }));
  };

  const updateCourse = (id, patch) => {
    setData(prev => ({ ...prev, courses: prev.courses.map(c => c.id === id ? { ...c, ...patch } : c) }));
  };

  const updateQuote = (index, text) => {
    setData(prev => ({ ...prev, quotes: prev.quotes.map((q, i) => i === index ? text : q) }));
  };
  const deleteQuote = (index) => {
    setData(prev => ({ ...prev, quotes: prev.quotes.filter((_, i) => i !== index) }));
  };
  const addQuote = (text) => {
    if (!text.trim()) return;
    setData(prev => ({ ...prev, quotes: [...prev.quotes, text.trim()] }));
  };

  const addAlarm = (alarm) => {
    setData(prev => ({ ...prev, alarms: [...prev.alarms, { id: genId(), ...alarm }] }));
  };
  const updateAlarm = (id, patch) => {
    setData(prev => ({ ...prev, alarms: prev.alarms.map(a => a.id === id ? { ...a, ...patch } : a) }));
  };
  const deleteAlarm = (id) => {
    setData(prev => ({ ...prev, alarms: prev.alarms.filter(a => a.id !== id) }));
  };

  const addTransaction = (tx) => {
    setData(prev => ({ ...prev, transactions: [...prev.transactions, { id: genId(), ...tx }] }));
  };
  const deleteTransaction = (id) => {
    setData(prev => ({ ...prev, transactions: prev.transactions.filter(t => t.id !== id) }));
  };

  const addExercise = (ex) => {
    setData(prev => ({ ...prev, exercises: [...prev.exercises, { id: genId(), name: ex.name.trim(), sets: ex.sets, reps: ex.reps }] }));
  };
  const deleteExercise = (id) => {
    setData(prev => ({ ...prev, exercises: prev.exercises.filter(e => e.id !== id) }));
  };
  const toggleExercise = (id) => {
    setData(prev => {
      const key = todayKey();
      const log = { ...prev.exerciseLog };
      const day = { ...(log[key] || {}) };
      day[id] = !day[id];
      log[key] = day;
      return { ...prev, exerciseLog: log };
    });
  };

  const saveTemplate = (name) => {
    setData(prev => ({
      ...prev,
      templates: [...prev.templates, { id: genId(), name, schedule: JSON.parse(JSON.stringify(prev.schedule)) }],
    }));
  };
  const applyTemplate = (id) => {
    setData(prev => {
      const tpl = prev.templates.find(t => t.id === id);
      if (!tpl) return prev;
      return { ...prev, schedule: JSON.parse(JSON.stringify(tpl.schedule)) };
    });
  };
  const deleteTemplate = (id) => {
    setData(prev => ({ ...prev, templates: prev.templates.filter(t => t.id !== id) }));
  };

  const handleExport = () => downloadJSON(data, `bitacora-${todayKey()}.json`);
  const handleImport = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        setData(migrateData(parsed));
      } catch (err) {
        window.alert('Ese archivo no se pudo leer. Asegúrate de que sea un JSON exportado desde la Bitácora.');
      }
    };
    reader.readAsText(file);
  };

  const actions = {
    toggleHabit, addHabit, updateHabit, deleteHabit,
    setMood, setNote,
    toggleTask, updateTaskText, updateTaskCategory, updateTaskCourse, toggleTaskImportant, deleteTask, addTask,
    updateBlock, addBlock, deleteBlock, copySchedule,
    updateGoal, addGoal, deleteGoal, setWeeklyIncome, updateCourse,
    updateQuote, deleteQuote, addQuote,
    addAlarm, updateAlarm, deleteAlarm,
    addTransaction, deleteTransaction,
    addExercise, deleteExercise, toggleExercise,
    saveTemplate, applyTemplate, deleteTemplate,
  };

  const sizeKB = estimateSizeKB(data);
  const sizeWarn = sizeKB > 4000; // storage.set has a 5MB per-key limit

  return (
    <div className="bitacora">
      <style>{STYLES}</style>
      <div className="bitacora__container">
        <Header now={now} />
        <Nav tab={tab} setTab={setTab} />
        <AlertBanner message={alert} onClose={() => setAlert(null)} />
        {tab === 'hoy' && <HoyTab data={data} now={now} actions={actions} goToSemana={() => setTab('semana')} />}
        {tab === 'semana' && <SemanaTab data={data} actions={actions} />}
        {tab === 'plantillas' && <PlantillasTab data={data} actions={actions} />}
        {tab === 'habitos' && <HabitosTab data={data} actions={actions} />}
        {tab === 'mes' && <MesTab data={data} now={now} />}
        {tab === 'pendientes' && <PendientesTab data={data} now={now} actions={actions} />}
        {tab === 'recordatorios' && <RecordatoriosTab data={data} actions={actions} />}
        {tab === 'metas' && <MetasTab data={data} actions={actions} />}
        {tab === 'frases' && <FrasesTab data={data} now={now} actions={actions} />}
        <DataFooter onExport={handleExport} onImport={handleImport} sizeKB={sizeKB} sizeWarn={sizeWarn} />
      </div>
    </div>
  );
}
