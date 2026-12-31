/* New Year's Card — standalone Home Assistant dashboard resource. */
export const TRANSLATIONS = {
  es: { before: 'Faltan {time} para el Año Nuevo', happy: 'Feliz Año Nuevo', units: ['días', 'horas', 'minutos', 'segundos'], loading: 'Buscando una vista aérea…', empty: 'No se encontró una vista aérea. Configura una fotografía local o MapTiler.', error: 'No se pudo cargar la fotografía. Revisa la fuente de imagen.', retry: 'Reintentar' },
  en: { before: '{time} until New Year', happy: 'Happy New Year', units: ['days', 'hours', 'minutes', 'seconds'], loading: 'Finding an aerial view…', empty: 'No aerial view found. Configure a local photograph or MapTiler.', error: 'The photograph could not be loaded. Check the image source.', retry: 'Retry' },
  fr: { before: 'Encore {time} avant le Nouvel An', happy: 'Bonne année', units: ['jours', 'heures', 'minutes', 'secondes'], loading: 'Recherche d’une vue aérienne…', empty: 'Aucune vue aérienne trouvée. Configurez une photo locale ou MapTiler.', error: 'Impossible de charger la photo. Vérifiez la source.', retry: 'Réessayer' },
  de: { before: 'Noch {time} bis Neujahr', happy: 'Frohes neues Jahr', units: ['Tage', 'Stunden', 'Minuten', 'Sekunden'], loading: 'Luftbild wird gesucht…', empty: 'Kein Luftbild gefunden. Lokales Foto oder MapTiler konfigurieren.', error: 'Foto konnte nicht geladen werden. Bildquelle prüfen.', retry: 'Erneut versuchen' },
  it: { before: 'Mancano {time} a Capodanno', happy: 'Buon anno', units: ['giorni', 'ore', 'minuti', 'secondi'], loading: 'Ricerca di una vista aerea…', empty: 'Nessuna vista aerea trovata. Configura una foto locale o MapTiler.', error: 'Impossibile caricare la foto. Verifica la fonte.', retry: 'Riprova' },
  pt: { before: 'Faltam {time} para o Ano Novo', happy: 'Feliz Ano Novo', units: ['dias', 'horas', 'minutos', 'segundos'], loading: 'Procurando uma vista aérea…', empty: 'Nenhuma vista aérea encontrada. Configure uma foto local ou MapTiler.', error: 'Não foi possível carregar a foto. Verifique a fonte.', retry: 'Tentar novamente' },
  nl: { before: 'Nog {time} tot Nieuwjaar', happy: 'Gelukkig nieuwjaar', units: ['dagen', 'uren', 'minuten', 'seconden'], loading: 'Luchtfoto zoeken…', empty: 'Geen luchtfoto gevonden. Stel een lokale foto of MapTiler in.', error: 'De foto kon niet worden geladen. Controleer de bron.', retry: 'Opnieuw proberen' },
  ca: { before: 'Falten {time} per a l’Any Nou', happy: 'Feliç Any Nou', units: ['dies', 'hores', 'minuts', 'segons'], loading: 'Cercant una vista aèria…', empty: 'No s’ha trobat cap vista aèria. Configura una foto local o MapTiler.', error: 'No s’ha pogut carregar la foto. Revisa la font.', retry: 'Torna-ho a provar' },
  ja: { before: '新年まであと{time}', happy: '明けましておめでとうございます', units: ['日', '時間', '分', '秒'], loading: '航空写真を検索中…', empty: '航空写真が見つかりません。ローカル写真またはMapTilerを設定してください。', error: '写真を読み込めませんでした。画像ソースを確認してください。', retry: '再試行' },
  zh: { before: '距离新年还有{time}', happy: '新年快乐', units: ['天', '小时', '分钟', '秒'], loading: '正在查找航拍照片…', empty: '未找到航拍照片。请配置本地照片或MapTiler。', error: '无法加载照片。请检查图片来源。', retry: '重试' }
};

export function resolveLanguage(value = 'en') {
  const locale = String(value).replaceAll('_', '-');
  try { const canonical = Intl.getCanonicalLocales(locale)[0] || 'en', text = TRANSLATIONS[canonical.split('-')[0].toLowerCase()]; return { locale: text ? canonical : 'en', text: text || TRANSLATIONS.en }; }
  catch { return { locale: 'en', text: TRANSLATIONS.en }; }
}

const NO_LOCAL_IMAGE = {
  es: 'Todavía no hay una fotografía incluida para esta ubicación.',
  en: 'No photograph is included for this location yet.',
  fr: 'Aucune photographie n’est encore incluse pour ce lieu.',
  de: 'Für diesen Standort ist noch kein Foto enthalten.',
  it: 'Non è ancora inclusa una fotografia per questa località.',
  pt: 'Ainda não há uma fotografia incluída para esta localização.',
  nl: 'Er is nog geen foto beschikbaar voor deze locatie.',
  ca: 'Encara no hi ha cap fotografia inclosa per a aquesta ubicació.',
  ja: 'この場所の写真はまだ含まれていません。',
  zh: '尚未包含此位置的照片。'
};

const durationFormatters = new Map();
export function formatDuration(values, locale) {
  if (!durationFormatters.has(locale)) durationFormatters.set(locale, {
    units: ['day', 'hour', 'minute', 'second'].map(unit => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long', useGrouping: false })),
    list: new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' })
  });
  const f = durationFormatters.get(locale), first = Math.max(0, values.findIndex(value => value > 0));
  return f.list.format(values.slice(first).map((value, i) => f.units[first + i].format(value)));
}

const formatters = new Map();
export function zonedParts(timestamp, timeZone) {
  if (!formatters.has(timeZone)) formatters.set(timeZone, new Intl.DateTimeFormat('en-GB-u-ca-gregory-nu-latn', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }));
  return Object.fromEntries(formatters.get(timeZone).formatToParts(timestamp).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
}

// Resolve local midnight using the offset at the target date (including DST).
export function newYearInstant(year, timeZone) {
  const wall = Date.UTC(year, 0, 1);
  let candidate = wall;
  for (let i = 0; i < 8; i++) {
    const p = zonedParts(candidate, timeZone);
    const delta = wall - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    if (!delta) return candidate;
    candidate += delta;
  }
  throw new Error('Cannot resolve New Year in this time zone');
}

export function countdown(now, timeZone, celebrationHours = 24) {
  const { year } = zonedParts(now, timeZone);
  const start = newYearInstant(year, timeZone);
  const celebrating = now >= start && now < start + celebrationHours * 3600000;
  const target = celebrating ? start : newYearInstant(year + 1, timeZone);
  let remaining = Math.max(0, Math.ceil((target - now) / 1000));
  const values = [86400, 3600, 60, 1].map(size => { const value = Math.floor(remaining / size); remaining %= size; return value; });
  return { celebrating, year: celebrating ? year : year + 1, target, values };
}

export function safeUrl(value, allowLocal = false) {
  if (typeof value !== 'string' || !value.trim()) return '';
  // Reject control characters and spaces deliberately when accepting local paths.
  // eslint-disable-next-line no-control-regex
  if (allowLocal && /^\/(?!\/)/.test(value) && !/[\\\u0000-\u0020]/.test(value)) return value;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; }
}

export function validateConfig(config) {
  const c = { image_provider: 'local', zoom: 12, height: 420, celebration_hours: 24, ...config };
  if (!['local', 'google', 'commons', 'maptiler', 'custom'].includes(c.image_provider)) throw new Error('image_provider: local | google | commons | maptiler | custom');
  for (const [key, min, max] of [['zoom', 0, 20], ['height', 280, 1000], ['celebration_hours', 1 / 60, 168], ['latitude', -90, 90], ['longitude', -180, 180]]) {
    if (c[key] !== undefined && (typeof c[key] !== 'number' || !Number.isFinite(c[key]) || c[key] < min || c[key] > max)) throw new Error(`Invalid ${key}: ${min}…${max}`);
  }
  if ((c.latitude === undefined) !== (c.longitude === undefined)) throw new Error('Set both latitude and longitude');
  if (c.image_provider === 'custom' && !safeUrl(c.image_url, true)) throw new Error('image_url must be HTTPS or a local /path');
  if (c.image_provider === 'maptiler' && !String(c.maptiler_api_key || '').trim()) throw new Error('maptiler_api_key is required');
  if (c.time_zone) new Intl.DateTimeFormat('en', { timeZone: c.time_zone }).format();
  return c;
}

export const CARD_VERSION = '1.2.0';

// Work with the actual dashboard configuration, never browser-only storage.
const configJSON = value => JSON.stringify(value, (_key, item) => item && !Array.isArray(item) && typeof item === 'object'
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
const configAt = (value, path) => path.reduce((item, key) => item?.[key], value);

export function findCardPath(dashboard, cardConfig) {
  const identical = [], equivalent = [];
  const visit = (value, path) => {
    if (!value || typeof value !== 'object') return;
    if (value === cardConfig) identical.push(path);
    else if (!Array.isArray(value) && value.type === 'custom:new-year-card' && configJSON(value) === configJSON(cardConfig)) equivalent.push(path);
    for (const key of Object.keys(value)) visit(value[key], [...path, Array.isArray(value) ? Number(key) : key]);
  };
  visit(dashboard, []);
  const matches = identical.length ? identical : equivalent;
  if (matches.length !== 1) throw new Error('unavailable');
  return matches[0];
}

export function dashboardContext(element, cardConfig) {
  if (element.preview) throw new Error('previewMode');
  for (let node = element; node; node = node.parentNode || node.host) {
    if (node.localName === 'hui-dialog-edit-card') throw new Error('previewMode');
    const lovelace = node.lovelace;
    if (!lovelace || typeof lovelace.saveConfig !== 'function') continue;
    if (lovelace.mode !== 'storage') throw new Error(lovelace.mode === 'yaml' ? 'yamlMode' : 'unavailable');
    const raw = lovelace.rawConfig || lovelace.config;
    const path = findCardPath(lovelace.config, cardConfig);
    if (configJSON(configAt(raw, path)) !== configJSON(cardConfig)) throw new Error('unavailable');
    return { lovelace, path, snapshot: structuredClone(raw) };
  }
  throw new Error('unavailable');
}

export function backgroundConfig(config, url) {
  const next = structuredClone(config);
  const clean = typeof url === 'string' ? url.trim() : '';
  if (clean && !safeUrl(clean, true)) throw new Error('invalid');
  if (!clean || clean !== next.image_url) {
    for (const key of ['image_credit', 'image_credit_url', 'image_license_url']) delete next[key];
  }
  if (clean) { next.image_provider = 'custom'; next.image_url = safeUrl(clean, true); }
  else { delete next.image_provider; delete next.image_url; }
  return next;
}

export async function saveDashboardBackground(hass, context, url) {
  if (!hass.user?.is_admin) throw new Error('adminOnly');
  const { lovelace, path, snapshot } = context;
  if (lovelace.mode !== 'storage') throw new Error('yamlMode');
  if (configJSON(lovelace.rawConfig || lovelace.config) !== configJSON(snapshot)) throw new Error('conflict');
  if (typeof hass.callWS !== 'function') throw new Error('unavailable');
  // Refuse stale dialogs rather than overwriting another browser's edits.
  const latest = await hass.callWS({ type: 'lovelace/config', url_path: lovelace.urlPath ?? null, force: false });
  if (configJSON(latest) !== configJSON(snapshot)) throw new Error('conflict');
  const original = configAt(latest, path);
  if (original?.type !== 'custom:new-year-card') throw new Error('unavailable');
  const nextCard = backgroundConfig(original, url);
  const updated = structuredClone(latest);
  const parent = configAt(updated, path.slice(0, -1));
  parent[path.at(-1)] = nextCard;
  await lovelace.saveConfig(updated);
  return nextCard;
}

const SETTINGS_TEXT = {
  en: { title: 'Background image', url: 'Image URL', hint: 'Direct HTTPS image URL or a local /local/ path.', preview: 'Image preview', save: 'Save', reset: 'Reset', cancel: 'Cancel', shared: 'Saved in this dashboard for all devices. Reset returns to the automatic city photograph.', loading: 'Loading preview…', invalid: 'Enter a direct HTTPS image URL or a local path.', loadError: 'The image could not be loaded. Check the URL and access permissions.', saving: 'Saving…', saveError: 'Could not save the dashboard. No changes were applied.', yamlMode: 'This dashboard is managed in YAML. Set image_provider and image_url in its card configuration.', unavailable: 'Could not identify this card in an editable dashboard. Use the dashboard card editor.', previewMode: 'Save the card in your dashboard before using this button.', adminOnly: 'Only administrators can change the background.', conflict: 'The dashboard changed while this window was open. Close it and try again.', automatic: 'Automatic city photograph' },
  es: { title: 'Imagen de fondo', url: 'URL de la imagen', hint: 'URL HTTPS directa de una imagen o ruta local /local/.', preview: 'Vista previa de la imagen', save: 'Guardar', reset: 'Restablecer', cancel: 'Cancelar', shared: 'Se guarda en este dashboard para todos los dispositivos. Restablecer recupera la fotografía automática de la ciudad.', loading: 'Cargando vista previa…', invalid: 'Introduce una URL HTTPS directa o una ruta local.', loadError: 'No se pudo cargar la imagen. Comprueba la URL y los permisos de acceso.', saving: 'Guardando…', saveError: 'No se pudo guardar el dashboard. No se aplicaron cambios.', yamlMode: 'Este dashboard se gestiona mediante YAML. Modifica image_provider e image_url en la configuración de la tarjeta.', unavailable: 'No se pudo identificar esta tarjeta en un dashboard editable. Usa el editor de la tarjeta.', previewMode: 'Guarda primero la tarjeta en el dashboard para usar este botón.', adminOnly: 'Solo los administradores pueden cambiar el fondo.', conflict: 'El dashboard cambió mientras esta ventana estaba abierta. Ciérrala e inténtalo de nuevo.', automatic: 'Fotografía automática de la ciudad' },
  fr: { title: 'Image de fond', url: 'URL de l’image', hint: 'URL HTTPS directe ou chemin local /local/.', preview: 'Aperçu de l’image', save: 'Enregistrer', reset: 'Réinitialiser', cancel: 'Annuler', shared: 'Enregistré dans ce tableau de bord pour tous les appareils. Réinitialiser rétablit la photo automatique de la ville.', loading: 'Chargement de l’aperçu…', invalid: 'Saisissez une URL HTTPS directe ou un chemin local.', loadError: 'Impossible de charger l’image. Vérifiez l’URL et les autorisations.', saving: 'Enregistrement…', saveError: 'Impossible d’enregistrer. Aucune modification appliquée.', yamlMode: 'Ce tableau de bord est géré en YAML. Modifiez image_provider et image_url dans la carte.', unavailable: 'Carte introuvable dans un tableau de bord modifiable. Utilisez l’éditeur de carte.', previewMode: 'Enregistrez d’abord la carte dans le tableau de bord.', adminOnly: 'Seuls les administrateurs peuvent modifier le fond.', conflict: 'Le tableau de bord a changé. Fermez cette fenêtre et réessayez.', automatic: 'Photographie automatique de la ville' },
  de: { title: 'Hintergrundbild', url: 'Bild-URL', hint: 'Direkte HTTPS-Bild-URL oder lokaler /local/-Pfad.', preview: 'Bildvorschau', save: 'Speichern', reset: 'Zurücksetzen', cancel: 'Abbrechen', shared: 'Wird für alle Geräte im Dashboard gespeichert. Zurücksetzen stellt das automatische Stadtfoto wieder her.', loading: 'Vorschau wird geladen…', invalid: 'Direkte HTTPS-URL oder lokalen Pfad eingeben.', loadError: 'Bild konnte nicht geladen werden. URL und Zugriffsrechte prüfen.', saving: 'Wird gespeichert…', saveError: 'Dashboard konnte nicht gespeichert werden. Keine Änderungen übernommen.', yamlMode: 'Dieses Dashboard wird über YAML verwaltet. image_provider und image_url in der Karte ändern.', unavailable: 'Karte in keinem bearbeitbaren Dashboard gefunden. Karteneditor verwenden.', previewMode: 'Karte zuerst im Dashboard speichern.', adminOnly: 'Nur Administratoren können den Hintergrund ändern.', conflict: 'Das Dashboard wurde geändert. Fenster schließen und erneut versuchen.', automatic: 'Automatisches Stadtfoto' },
  it: { title: 'Immagine di sfondo', url: 'URL dell’immagine', hint: 'URL HTTPS diretto o percorso locale /local/.', preview: 'Anteprima immagine', save: 'Salva', reset: 'Ripristina', cancel: 'Annulla', shared: 'Salvata nella dashboard per tutti i dispositivi. Ripristina torna alla foto automatica della città.', loading: 'Caricamento anteprima…', invalid: 'Inserisci un URL HTTPS diretto o un percorso locale.', loadError: 'Impossibile caricare l’immagine. Controlla URL e autorizzazioni.', saving: 'Salvataggio…', saveError: 'Impossibile salvare. Nessuna modifica applicata.', yamlMode: 'Questa dashboard è gestita in YAML. Modifica image_provider e image_url nella scheda.', unavailable: 'Scheda non identificata in una dashboard modificabile. Usa l’editor della scheda.', previewMode: 'Salva prima la scheda nella dashboard.', adminOnly: 'Solo gli amministratori possono cambiare lo sfondo.', conflict: 'La dashboard è cambiata. Chiudi questa finestra e riprova.', automatic: 'Fotografia automatica della città' },
  pt: { title: 'Imagem de fundo', url: 'URL da imagem', hint: 'URL HTTPS direto ou caminho local /local/.', preview: 'Prévia da imagem', save: 'Salvar', reset: 'Restaurar', cancel: 'Cancelar', shared: 'Salva neste painel para todos os dispositivos. Restaurar recupera a foto automática da cidade.', loading: 'Carregando prévia…', invalid: 'Insira um URL HTTPS direto ou um caminho local.', loadError: 'Não foi possível carregar a imagem. Verifique o URL e as permissões.', saving: 'Salvando…', saveError: 'Não foi possível salvar. Nenhuma alteração foi aplicada.', yamlMode: 'Este painel é gerenciado por YAML. Altere image_provider e image_url na configuração do cartão.', unavailable: 'Não foi possível identificar o cartão em um painel editável. Use o editor do cartão.', previewMode: 'Salve primeiro o cartão no painel.', adminOnly: 'Somente administradores podem alterar o fundo.', conflict: 'O painel mudou. Feche esta janela e tente novamente.', automatic: 'Fotografia automática da cidade' },
  nl: { title: 'Achtergrondafbeelding', url: 'Afbeeldings-URL', hint: 'Directe HTTPS-afbeeldings-URL of lokaal /local/-pad.', preview: 'Afbeeldingsvoorbeeld', save: 'Opslaan', reset: 'Herstellen', cancel: 'Annuleren', shared: 'Opgeslagen in dit dashboard voor alle apparaten. Herstellen kiest weer de automatische stadsfoto.', loading: 'Voorbeeld laden…', invalid: 'Voer een directe HTTPS-URL of lokaal pad in.', loadError: 'Afbeelding kon niet worden geladen. Controleer URL en toegang.', saving: 'Opslaan…', saveError: 'Dashboard kon niet worden opgeslagen. Niets gewijzigd.', yamlMode: 'Dit dashboard wordt via YAML beheerd. Wijzig image_provider en image_url in de kaart.', unavailable: 'Kaart niet gevonden in een bewerkbaar dashboard. Gebruik de kaarteditor.', previewMode: 'Sla de kaart eerst op in het dashboard.', adminOnly: 'Alleen beheerders kunnen de achtergrond wijzigen.', conflict: 'Het dashboard is gewijzigd. Sluit dit venster en probeer opnieuw.', automatic: 'Automatische stadsfoto' },
  ca: { title: 'Imatge de fons', url: 'URL de la imatge', hint: 'URL HTTPS directa o ruta local /local/.', preview: 'Vista prèvia de la imatge', save: 'Desa', reset: 'Restableix', cancel: 'Cancel·la', shared: 'Es desa en aquest tauler per a tots els dispositius. Restablir recupera la foto automàtica de la ciutat.', loading: 'Carregant la vista prèvia…', invalid: 'Introdueix una URL HTTPS directa o una ruta local.', loadError: 'No s’ha pogut carregar la imatge. Revisa la URL i els permisos.', saving: 'Desant…', saveError: 'No s’ha pogut desar. No s’ha aplicat cap canvi.', yamlMode: 'Aquest tauler es gestiona amb YAML. Modifica image_provider i image_url a la targeta.', unavailable: 'No s’ha identificat la targeta en un tauler editable. Utilitza l’editor de targetes.', previewMode: 'Desa primer la targeta al tauler.', adminOnly: 'Només els administradors poden canviar el fons.', conflict: 'El tauler ha canviat. Tanca la finestra i torna-ho a provar.', automatic: 'Fotografia automàtica de la ciutat' },
  ja: { title: '背景画像', url: '画像のURL', hint: '画像の直接HTTPS URL、または/local/のローカルパス。', preview: '画像のプレビュー', save: '保存', reset: 'リセット', cancel: 'キャンセル', shared: 'すべての端末で使えるようにダッシュボードに保存します。リセットで都市の自動写真に戻ります。', loading: 'プレビューを読み込み中…', invalid: '直接HTTPS URLまたはローカルパスを入力してください。', loadError: '画像を読み込めません。URLとアクセス権を確認してください。', saving: '保存中…', saveError: '保存できませんでした。変更は適用されていません。', yamlMode: 'このダッシュボードはYAMLで管理されています。カードのimage_providerとimage_urlを変更してください。', unavailable: '編集可能なダッシュボードでカードを特定できません。カードエディターを使用してください。', previewMode: '先にカードをダッシュボードに保存してください。', adminOnly: '背景を変更できるのは管理者のみです。', conflict: 'ダッシュボードが変更されました。このウィンドウを閉じて再試行してください。', automatic: '都市の自動写真' },
  zh: { title: '背景图片', url: '图片网址', hint: '图片的直接HTTPS网址或/local/本地路径。', preview: '图片预览', save: '保存', reset: '重置', cancel: '取消', shared: '保存在此仪表盘中，供所有设备使用。重置后恢复自动城市照片。', loading: '正在加载预览…', invalid: '请输入直接HTTPS网址或本地路径。', loadError: '无法加载图片。请检查网址和访问权限。', saving: '正在保存…', saveError: '无法保存仪表盘。未应用任何更改。', yamlMode: '此仪表盘由YAML管理。请在卡片配置中修改image_provider和image_url。', unavailable: '无法在可编辑的仪表盘中识别此卡片。请使用卡片编辑器。', previewMode: '请先将卡片保存到仪表盘。', adminOnly: '只有管理员可以更改背景。', conflict: '仪表盘已更改。请关闭此窗口后重试。', automatic: '自动城市照片' }
};

function plainText(html) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  return doc.body.textContent.replace(/\s+/g, ' ').trim();
}

export function cityDistance(latitude, longitude, city) {
  const radians = degrees => degrees * Math.PI / 180;
  const a = Math.sin(radians(city.latitude - latitude) / 2) ** 2
    + Math.cos(radians(latitude)) * Math.cos(radians(city.latitude)) * Math.sin(radians(city.longitude - longitude) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function selectCatalogCity(catalog, latitude, longitude) {
  if (![latitude, longitude].every(Number.isFinite) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error('Invalid HA coordinates');
  let selected = null, distance = Infinity;
  for (const city of catalog.cities || []) {
    if (![city.latitude, city.longitude, city.radius_km].every(Number.isFinite) || Math.abs(city.latitude) > 90 || Math.abs(city.longitude) > 180 || city.radius_km <= 0) continue;
    if (typeof city.image !== 'string' || !/^assets\/cities\/[a-z0-9-]+\.(?:jpg|webp)$/.test(city.image) || !safeUrl(city.source) || !safeUrl(city.license_url)) continue;
    const km = cityDistance(latitude, longitude, city);
    if (km <= city.radius_km && km < distance) { selected = city; distance = km; }
  }
  return selected;
}

let catalogRequest;
export async function localCityImage(latitude, longitude, signal) {
  const catalogUrl = new URL('./city-catalog.json', import.meta.url);
  const resourceVersion = new URL(import.meta.url).searchParams.get('v');
  if (resourceVersion) catalogUrl.searchParams.set('v', resourceVersion);
  if (!catalogRequest) {
    catalogRequest = fetch(catalogUrl, { credentials: 'same-origin' }).then(response => {
      if (!response.ok) throw new Error('Local city catalog unavailable');
      return response.json();
    }).catch(error => { catalogRequest = undefined; throw error; });
  }
  // The shared catalog fetch is not aborted when another card disconnects.
  const catalog = await catalogRequest;
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  const city = selectCatalogCity(catalog, latitude, longitude);
  if (!city) return null;
  const imageUrl = new URL(city.image, catalogUrl);
  imageUrl.searchParams.set('v', String(catalog.version));
  return { city: city.name, url: imageUrl.href, source: city.source,
    credit: city.credit, licenseUrl: city.license_url,
    extra: 'GeoNames · CC BY 4.0 · WebP · Recorte y capa oscura de presentación' };
}

export async function commonsImage(lat, lon, signal) {
  const query = async params => {
    const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error('Commons HTTP error');
    const data = await response.json();
    if (data.error) throw new Error('Commons API error');
    return data;
  };
  const params = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: '6', gsrlimit: '8',
    gsrsearch: `nearcoord:10km,${lat},${lon} ("aerial view" OR "aerial photograph" OR "drone view" OR "vista aérea" OR "Luftbild" OR "vue aérienne") filetype:bitmap`,
    prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '1600' });
  let data;
  try { data = await query(params); } catch (error) { if (signal.aborted) throw error; }
  // The search service sometimes reports overload. GeoData can still find nearby
  // files independently; inspect only titles that explicitly suggest an aerial view.
  if (!data?.query?.pages) {
    const nearby = await query(new URLSearchParams({ action: 'query', format: 'json', origin: '*', list: 'geosearch', gsnamespace: '6', gscoord: `${lat}|${lon}`, gsradius: '10000', gslimit: '100' }));
    const titles = (nearby.query?.geosearch || []).filter(page => /aerial|drone|bird.?s.eye|from.the.air|desde.el.aire|luftbild|a[eé]rien|a[eé]rea/i.test(page.title)).slice(0, 8).map(page => page.title);
    if (!titles.length) return null;
    data = await query(new URLSearchParams({ action: 'query', format: 'json', origin: '*', titles: titles.join('|'), prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '1600' }));
  }
  const pages = Object.values(data.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  for (const page of pages) {
    const info = page.imageinfo?.[0], meta = info?.extmetadata;
    if (!info || !['image/jpeg', 'image/png', 'image/webp'].includes(info.mime) || info.width < info.height || !meta) continue;
    const license = plainText(meta.LicenseShortName?.value), artist = plainText(meta.Artist?.value);
    // Only use recognizable licenses with enough metadata for visible attribution.
    if (!artist || !/^(CC BY(?:-SA)? [\d.]+|CC0(?: [\d.]+)?|Public domain)$/i.test(license)) continue;
    const url = safeUrl(info.thumburl || info.url), source = safeUrl(info.descriptionurl);
    if (!url || !source) continue;
    return { url, source, licenseUrl: safeUrl(meta.LicenseUrl?.value),
      credit: `${page.title.replace(/^File:/, '')} · ${artist} · ${license}`, extra: [...new Set([plainText(meta.Attribution?.value), plainText(meta.Credit?.value)].filter(Boolean))].join(' · ') };
  }
  return null;
}

export class NewYearCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._onVisibility = () => { this._tick(); this._syncFireworks(); };
    this._motion = matchMedia('(prefers-reduced-motion: reduce)');
    this._onMotion = () => { this._stopFireworks(); this._syncFireworks(); };
  }
  static getStubConfig() { return {}; }
  getCardSize() { return Math.ceil((this._config?.height || 420) / 50); }
  getGridOptions() { return { columns: 12, rows: Math.ceil(((this._config?.height || 420) + 8) / 56), min_columns: 6, min_rows: 5 }; }
  setConfig(config) {
    const normalized = validateConfig(config);
    this._rawConfig = config;
    this._config = normalized;
    this._imageKey = undefined;
    this._targetCache = undefined;
    this._build();
    this._update();
  }
  set hass(value) { this._hass = value; this._update(); }
  connectedCallback() {
    if (this._timer) return;
    document.addEventListener('visibilitychange', this._onVisibility);
    this._motion.addEventListener('change', this._onMotion);
    this._timer = setInterval(() => this._tick(), 250);
    this._update();
    this._syncFireworks();
  }
  disconnectedCallback() {
    this._closeSettings();
    clearInterval(this._timer); this._timer = undefined;
    document.removeEventListener('visibilitychange', this._onVisibility);
    this._motion.removeEventListener('change', this._onMotion);
    this._controller?.abort(); this._imageKey = undefined;
    this._stopFireworks();
  }
  _now() { return Date.now(); }
  _build() {
    this._closeSettings();
    this._stopFireworks();
    this._celebrating = undefined;
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;--gold:#f2d395;color:#fff;font-family:var(--primary-font-family,system-ui,sans-serif)}
      *{box-sizing:border-box}ha-card{display:block;position:relative;overflow:hidden;isolation:isolate;border-radius:var(--ha-card-border-radius,24px);background:#101a29;height:var(--ny-height);color:#fff;container-type:inline-size}
      .photo,.shade,canvas{position:absolute;inset:0;width:100%;height:100%}.photo{object-fit:cover;opacity:0;transition:opacity 1s;z-index:-3}.photo.ready{opacity:1}
      .shade{z-index:-2;background:linear-gradient(180deg,rgba(6,15,28,.24),rgba(6,15,28,.55) 45%,rgba(6,15,28,.95)),radial-gradient(ellipse at top,#31445c88,transparent)}
      canvas{z-index:-1;pointer-events:none}.content{height:100%;display:flex;flex-direction:column;padding:28px 28px 20px;align-items:center;text-align:center;justify-content:center;gap:14px}
      .place{position:absolute;top:25px;left:26px;right:76px;display:flex;align-items:center;gap:9px;text-align:left;font-size:12px;letter-spacing:.14em;text-transform:uppercase}.dot{width:6px;height:6px;flex:none;border-radius:50%;background:var(--gold);box-shadow:0 0 14px #f2d39588}
      .year{font-size:clamp(60px,19cqi,88px);font-weight:200;letter-spacing:-.055em;line-height:1;color:var(--gold);font-variant-numeric:tabular-nums}
      .message,.ending{font-size:clamp(17px,4.4cqi,23px);font-weight:400;line-height:1.45;margin:0;max-width:36em;text-wrap:balance}.rule{width:36px;height:1px;background:var(--gold);margin:0 0 3px}
      .timer{display:grid;grid-template-columns:repeat(4,1fr);width:100%;max-width:400px;gap:8px;margin-top:4px}.number{font-size:clamp(25px,8cqi,42px);font-weight:300;line-height:1.2;font-variant-numeric:tabular-nums}.unit{font-size:10px;letter-spacing:.08em;opacity:.7;margin-top:4px}.cell+.cell{border-left:1px solid #ffffff26}
      .source{position:absolute;bottom:0;left:0;right:0;max-height:27%;overflow:auto;background:#08101dd9;padding:6px 12px;font-size:9px;line-height:1.4;text-align:center;color:#eee}.source a{color:inherit}.source:empty{display:none}.status{position:absolute;bottom:12px;left:18px;right:18px;font-size:11px;line-height:1.5;color:#d6dde8}.status:empty{display:none}
      button{font:inherit;color:var(--gold);border:1px solid #f2d39566;background:#101a29;padding:5px 10px;border-radius:6px;margin-left:7px;cursor:pointer}button:focus-visible,a:focus-visible{outline:2px solid var(--gold);outline-offset:2px}[hidden]{display:none!important}.content{padding-bottom:54px;padding-top:60px;gap:12px}
      .compact .content{padding-top:47px;padding-bottom:50px;gap:7px}.compact .year{font-size:45px}.compact .message,.compact .ending{font-size:14px}.compact .number{font-size:24px}.compact .unit{font-size:9px}.compact .status{font-size:10px;bottom:6px}.compact .place{top:17px}
      @media(prefers-reduced-motion:reduce){.photo{transition:none}}
      .settings-toggle{position:absolute;inset-block-start:14px;inset-inline-end:14px;width:36px;height:36px;margin:0;padding:0;font-size:23px;line-height:1;border-radius:50%;background:#0b1424b8;color:var(--gold);z-index:2}
      dialog{width:min(560px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;border:1px solid #66748c66;border-radius:20px;padding:24px;background:var(--card-background-color,#101a29);color:var(--primary-text-color,#eef2fa);font:15px/1.5 var(--primary-font-family,system-ui,sans-serif);box-shadow:0 20px 90px #0009}
      dialog::backdrop{background:#0009;backdrop-filter:blur(4px)}dialog h2{margin:0 0 8px;font-size:22px;font-weight:500}dialog p{font-size:13px;color:var(--secondary-text-color,#b6c1d4);margin:8px 0 18px}dialog label{display:block;margin:16px 0 6px}dialog input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #8291a777;border-radius:9px;background:var(--primary-background-color,#0a1322);color:inherit;font:inherit}dialog input:focus-visible{outline:2px solid var(--primary-color,#f2d395);outline-offset:2px}
      .settings-preview{aspect-ratio:16/9;display:grid;place-items:center;background:#080f1a;color:#b6c1d4;margin-top:18px;border-radius:12px;overflow:hidden;font-size:13px;text-align:center}.settings-preview img{width:100%;height:100%;object-fit:cover}.settings-message{min-height:1.5em;margin:10px 0;white-space:pre-wrap}.settings-message[role=alert]{color:var(--error-color,#ff9f9f)}.settings-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:20px}dialog button{margin:0;padding:9px 16px;color:var(--primary-color,#f2d395)}dialog button:disabled{opacity:.45;cursor:default}.settings-save{font-weight:600}
    </style><ha-card><img class="photo" alt="" referrerpolicy="no-referrer"><div class="shade"></div><canvas aria-hidden="true"></canvas><button type="button" class="settings-toggle" hidden>⚙</button><div class="content"><div class="place"><span class="dot"></span><span class="city"></span></div><div class="year"></div><div class="rule"></div><h2 class="message"></h2><div class="announcement" role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></div><div class="timer" aria-hidden="true">${[0, 1, 2, 3].map(() => '<div class="cell"><div class="number"></div><div class="unit"></div></div>').join('')}</div><p class="ending" aria-hidden="true"></p><div class="status"></div></div><div class="source"></div></ha-card>
    <dialog class="settings-dialog" aria-labelledby="settings-title" aria-describedby="settings-shared"><h2 id="settings-title"></h2><p id="settings-shared"></p><label for="settings-url"></label><input id="settings-url" type="text" inputmode="url" autocomplete="off" spellcheck="false" aria-describedby="settings-hint"><p id="settings-hint"></p><div class="settings-preview"></div><div class="settings-message" role="status" aria-live="polite"></div><div class="settings-actions"><button type="button" class="settings-reset"></button><button type="button" class="settings-cancel"></button><button type="button" class="settings-save"></button></div></dialog>`;
    this.style.setProperty('--ny-height', `${this._config.height}px`);
    this.shadowRoot.querySelector('ha-card').classList.toggle('compact', this._config.height < 380);
    this._el = Object.fromEntries(['photo', 'city', 'year', 'message', 'announcement', 'timer', 'ending', 'status', 'source'].map(name => [name, this.shadowRoot.querySelector(`.${name}`)]));
    this._numbers = [...this.shadowRoot.querySelectorAll('.number')];
    this._units = [...this.shadowRoot.querySelectorAll('.unit')];
    this._lastAnnouncement = undefined;
    this.shadowRoot.querySelector('.settings-toggle').onclick = event => { event.stopPropagation(); this._openSettings(); };
  }
  _update() {
    if (!this._config || !this._hass || !this._el) return;
    const c = this._config, h = this._hass;
    this._language = resolveLanguage(c.language || h.locale?.language || h.language || 'en');
    this._zone = c.time_zone || h.config?.time_zone || 'UTC';
    const locationKey = `${c.latitude ?? h.config?.latitude}|${c.longitude ?? h.config?.longitude}`;
    this._el.city.textContent = c.city || (this._resolvedCity?.key === locationKey ? this._resolvedCity.city : '') || h.config?.location_name || 'Home Assistant';
    this._el.city.title = this._zone;
    this.shadowRoot.querySelector('ha-card').lang = this._language.locale;
    const settingsButton = this.shadowRoot.querySelector('.settings-toggle');
    settingsButton.hidden = !h.user?.is_admin;
    settingsButton.title = settingsButton.ariaLabel = this._settingsText().title;
    this._tick(); this._renderStatus();
    if (this.isConnected) this._loadImage();
  }
  _tick() {
    if (!this._language || !this._config || !this._el || !this.isConnected) return;
    const now = this._now(), parts = zonedParts(now, this._zone);
    // Recalculate target only at a year / zone / celebration configuration change.
    const cacheKey = `${parts.year}|${this._zone}|${this._config.celebration_hours}`;
    if (this._targetCache?.key !== cacheKey) this._targetCache = { key: cacheKey, start: newYearInstant(parts.year, this._zone), next: newYearInstant(parts.year + 1, this._zone) };
    const { start, next } = this._targetCache;
    const celebrating = now >= start && now < start + this._config.celebration_hours * 3600000;
    let seconds = celebrating ? 0 : Math.max(0, Math.ceil((next - now) / 1000));
    const values = [86400, 3600, 60, 1].map(size => { const v = Math.floor(seconds / size); seconds %= size; return v; });
    const { locale, text } = this._language, number = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
    const time = formatDuration(values, locale);
    const message = celebrating ? text.happy : text.before.replace('{time}', time);
    const [prefix, suffix = ''] = text.before.split('{time}');
    this._el.message.textContent = celebrating ? text.happy : prefix.trim();
    this._el.message.hidden = !celebrating && !prefix.trim();
    this._el.message.setAttribute('aria-label', message);
    this._el.ending.textContent = suffix.trim();
    this._el.ending.hidden = celebrating || !suffix.trim();
    this._el.year.textContent = String(celebrating ? parts.year : parts.year + 1);
    this._el.timer.hidden = celebrating;
    values.forEach((v, i) => { this._numbers[i].textContent = number.format(v); this._units[i].textContent = text.units[i]; });
    const announcement = celebrating ? `${text.happy} ${parts.year}` : '';
    if (announcement !== this._lastAnnouncement) { this._el.announcement.textContent = announcement; this._lastAnnouncement = announcement; }
    if (this._celebrating !== celebrating) { this._celebrating = celebrating; this._syncFireworks(); }
  }
  async _loadImage() {
    const c = this._config, lat = c.latitude ?? this._hass.config?.latitude, lon = c.longitude ?? this._hass.config?.longitude;
    const key = JSON.stringify([c.image_provider, lat, lon, c.image_url, c.maptiler_api_key, c.zoom, c.image_credit, c.image_credit_url, c.image_license_url]);
    if (this._imageKey === key) return;
    this._imageKey = key; this._controller?.abort();
    const controller = this._controller = new AbortController();
    this._el.photo.classList.remove('ready'); this._el.photo.removeAttribute('src'); this._el.source.replaceChildren();
    this._status = 'loading'; this._renderStatus();
    const timeout = setTimeout(() => controller.abort(), c.image_provider === 'google' ? 180000 : 15000);
    try {
      let image;
      if (c.image_provider === 'custom') image = { url: safeUrl(c.image_url, true), credit: c.image_credit || '', source: safeUrl(c.image_credit_url), licenseUrl: safeUrl(c.image_license_url) };
      else if (c.image_provider === 'local') {
        image = await localCityImage(lat, lon, controller.signal);
        if (controller !== this._controller || !this.isConnected || controller.signal.aborted) return;
        if (image) {
          this._resolvedCity = { key: `${lat}|${lon}`, city: String(image.city) };
          if (!c.city) this._el.city.textContent = this._resolvedCity.city;
        }
      }
      else if (c.image_provider === 'google') {
        let selected;
        if (this._hass.callApi) selected = await this._hass.callApi('GET', 'new_year_card/background');
        else {
          const params = new URLSearchParams({ latitude: lat, longitude: lon });
          const response = await fetch(`/api/new-year-background?${params}`, { signal: controller.signal, credentials: 'same-origin' });
          if (!response.ok) throw new Error('Google image selection service unavailable');
          selected = await response.json();
        }
        if (controller !== this._controller || !this.isConnected || controller.signal.aborted) return;
        if (!Number.isFinite(selected.width) || !Number.isFinite(selected.height) || selected.width < 1200 || selected.height < 675 || !safeUrl(selected.url) || !safeUrl(selected.source)) throw new Error('Invalid selected image');
        image = { ...selected, url: safeUrl(selected.url), source: safeUrl(selected.source), licenseUrl: safeUrl(selected.licenseUrl) };
        if (selected.city) {
          this._resolvedCity = { key: `${lat}|${lon}`, city: String(selected.city) };
          if (!c.city) this._el.city.textContent = this._resolvedCity.city;
        }
      }
      else {
        if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('Missing coordinates');
        if (c.image_provider === 'maptiler') {
          const params = new URLSearchParams({ key: c.maptiler_api_key, attribution: 'topright' });
          image = { url: `https://api.maptiler.com/maps/satellite-v4/static/${lon},${lat},${c.zoom}/1200x800.jpg?${params}`, credit: '© MapTiler · Satellite imagery providers', source: 'https://www.maptiler.com/copyright/' };
        } else image = await commonsImage(lat, lon, controller.signal);
      }
      if (controller !== this._controller || !this.isConnected || controller.signal.aborted) return;
      if (!image) { this._status = c.image_provider === 'local' ? 'uncovered' : 'empty'; this._renderStatus(); return; }
      // Preload before replacing; abort cancels late results when configuration changes.
      await new Promise((resolve, reject) => {
        const probe = new Image();
        const cleanup = () => { probe.onload = probe.onerror = null; controller.signal.removeEventListener('abort', aborted); };
        const aborted = () => { cleanup(); probe.src = ''; reject(new DOMException('Aborted', 'AbortError')); };
        probe.onload = () => { cleanup(); resolve(); }; probe.onerror = () => { cleanup(); reject(new Error('Image load failed')); };
        controller.signal.addEventListener('abort', aborted, { once: true });
        probe.referrerPolicy = 'no-referrer';
        if (controller.signal.aborted) aborted(); else probe.src = image.url;
      });
      if (controller !== this._controller || !this.isConnected) return;
      this._el.photo.style.objectFit = c.image_provider === 'maptiler' ? 'contain' : 'cover';
      this._el.photo.src = image.url; this._el.photo.classList.add('ready');
      this._el.source.replaceChildren();
      if (image.credit) {
        const credit = document.createElement(image.source ? 'a' : 'span'); credit.textContent = image.credit;
        if (image.source) { credit.href = image.source; credit.target = '_blank'; credit.rel = 'noopener noreferrer'; }
        this._el.source.append(credit);
        if (image.licenseUrl) { const a = document.createElement('a'); a.href = image.licenseUrl; a.textContent = ' ↗'; a.setAttribute('aria-label', 'License'); a.target = '_blank'; a.rel = 'noopener noreferrer'; this._el.source.append(a); }
        if (image.extra) this._el.source.append(document.createTextNode(` · ${image.extra}`));
      }
      this._status = ''; this._renderStatus();
    } catch {
      if (controller === this._controller && this.isConnected) { this._status = 'error'; this._renderStatus(); }
    } finally { clearTimeout(timeout); }
  }
  _renderStatus() {
    if (!this._el || !this._language) return;
    this._el.status.replaceChildren();
    if (!this._status) return;
    const statusText = this._status === 'uncovered' ? NO_LOCAL_IMAGE[this._language.locale.split('-')[0]] || NO_LOCAL_IMAGE.en : this._language.text[this._status] || '';
    this._el.status.append(document.createTextNode(statusText));
    if (this._status === 'error' || this._status === 'empty') {
      const button = document.createElement('button'); button.textContent = this._language.text.retry;
      button.onclick = () => { this._imageKey = undefined; this._loadImage(); };
      this._el.status.append(button);
    }
  }
  _settingsText() { return SETTINGS_TEXT[this._language?.locale.split('-')[0]] || SETTINGS_TEXT.en; }
  _openSettings() {
    if (!this._hass?.user?.is_admin || this._settings) return;
    const root = this.shadowRoot, text = this._settingsText();
    const state = this._settings = {
      dialog: root.querySelector('.settings-dialog'), input: root.querySelector('#settings-url'),
      preview: root.querySelector('.settings-preview'), message: root.querySelector('.settings-message'),
      save: root.querySelector('.settings-save'), reset: root.querySelector('.settings-reset'),
      cancel: root.querySelector('.settings-cancel'), sequence: 0, ready: false, busy: false
    };
    root.querySelector('#settings-title').textContent = text.title;
    root.querySelector('#settings-shared').textContent = text.shared;
    root.querySelector('label[for=settings-url]').textContent = text.url;
    root.querySelector('#settings-hint').textContent = text.hint;
    state.dialog.lang = this._language?.locale || 'en';
    state.save.textContent = text.save; state.reset.textContent = text.reset; state.cancel.textContent = text.cancel;
    state.input.value = this._config.image_provider === 'custom' ? this._config.image_url || '' : '';
    try { state.context = dashboardContext(this, this._rawConfig); }
    catch (error) { state.blocked = error.message; }
    state.input.oninput = () => {
      state.ready = false; this._settingsButtons();
      clearTimeout(state.timer);
      this._cancelSettingsProbe(state);
      state.timer = setTimeout(() => this._previewBackground(), 250);
    };
    state.input.onkeydown = event => {
      event.stopPropagation();
      if (event.key === 'Enter' && !state.save.disabled) { event.preventDefault(); this._saveBackground(false); }
    };
    state.save.onclick = () => this._saveBackground(false);
    state.reset.onclick = () => this._saveBackground(true);
    state.cancel.onclick = () => this._closeSettings();
    state.dialog.oncancel = event => { event.preventDefault(); if (!state.busy) this._closeSettings(); };
    state.dialog.onkeydown = event => event.stopPropagation();
    state.dialog.onclick = event => {
      const rect = state.dialog.getBoundingClientRect();
      if (event.target === state.dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) && !state.busy) this._closeSettings();
    };
    state.dialog.showModal();
    this._previewBackground();
    state.input.focus();
  }
  _settingsButtons() {
    const state = this._settings;
    if (!state) return;
    state.save.disabled = state.busy || !!state.blocked || !state.ready;
    state.reset.disabled = state.busy || !!state.blocked;
    state.cancel.disabled = state.input.disabled = state.busy;
  }
  _settingsMessage(key, error = false, detail = '') {
    if (!this._settings) return;
    const { message, blocked } = this._settings, text = this._settingsText();
    message.textContent = blocked ? text[blocked] || text.saveError : key ? `${text[key] || text.saveError}${detail ? ` · ${detail}` : ''}` : '';
    message.setAttribute('role', error || blocked ? 'alert' : 'status');
  }
  _cancelSettingsProbe(state) {
    state.sequence++;
    clearTimeout(state.timeout);
    if (state.probe) { state.probe.onload = state.probe.onerror = null; state.probe.src = ''; state.probe = undefined; }
  }
  _previewBackground() {
    const state = this._settings;
    if (!state || state.busy) return;
    this._cancelSettingsProbe(state);
    state.ready = false; state.url = undefined;
    this._settingsButtons();
    const input = state.input.value.trim(), text = this._settingsText();
    state.preview.textContent = input ? text.loading : text.automatic;
    if (!input) { this._settingsMessage(''); return; }
    const url = safeUrl(input, true);
    if (!url) { state.preview.textContent = text.preview; this._settingsMessage('invalid', true); return; }
    this._settingsMessage('loading');
    const sequence = state.sequence, probe = state.probe = new Image();
    probe.alt = text.preview; probe.referrerPolicy = 'no-referrer';
    probe.onload = () => {
      if (this._settings !== state || state.sequence !== sequence) return;
      clearTimeout(state.timeout);
      if (!probe.naturalWidth || !probe.naturalHeight) { probe.onerror(); return; }
      state.ready = true; state.url = url;
      state.preview.replaceChildren(probe);
      this._settingsMessage('preview', false, `${probe.naturalWidth} × ${probe.naturalHeight}`); this._settingsButtons();
    };
    probe.onerror = () => {
      if (this._settings !== state || state.sequence !== sequence) return;
      clearTimeout(state.timeout);
      state.ready = false; state.preview.textContent = text.preview;
      this._settingsMessage('loadError', true); this._settingsButtons();
    };
    state.timeout = setTimeout(() => {
      if (this._settings !== state || state.sequence !== sequence) return;
      probe.onerror?.(); this._cancelSettingsProbe(state);
    }, 15000);
    probe.src = url;
  }
  async _saveBackground(reset) {
    const state = this._settings;
    if (!state || state.busy || state.blocked || (!reset && (!state.ready || safeUrl(state.input.value.trim(), true) !== state.url))) return;
    state.busy = true; this._settingsButtons(); this._settingsMessage('saving');
    try {
      const next = await saveDashboardBackground(this._hass, state.context, reset ? '' : state.url);
      this._closeSettings();
      if (this.isConnected) this.setConfig(next);
    } catch (error) {
      if (this._settings !== state) return;
      state.busy = false;
      this._settingsMessage(error.message, true); this._settingsButtons();
    }
  }
  _closeSettings() {
    const state = this._settings;
    if (!state) return;
    clearTimeout(state.timer); this._cancelSettingsProbe(state);
    state.dialog.close(); this._settings = undefined;
  }
  _stopFireworks() { cancelAnimationFrame(this._frame); this._frame = undefined; }
  _syncFireworks() {
    this._stopFireworks();
    const canvas = this.shadowRoot.querySelector('canvas'), ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const rect = this.getBoundingClientRect(), width = rect.width || 400, height = this._config?.height || 420, dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * dpr; canvas.height = height * dpr; ctx.scale(dpr, dpr);
    if (!this._celebrating || !this.isConnected || document.hidden) return;
    const colors = ['#f2d395', '#ffb2ca', '#91dfff', '#ffffff'];
    const burst = (x, y, radius, color, alpha = 1) => {
      ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = 1.4;
      for (let i = 0; i < 36; i++) { const a = i * Math.PI * 2 / 36; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * radius * .7, y + Math.sin(a) * radius * .7); ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius); ctx.stroke(); }
      ctx.globalAlpha = 1;
    };
    if (this._motion.matches) { burst(width * .2, height * .25, 48, colors[0], .8); burst(width * .8, height * .35, 55, colors[2], .8); return; }
    let last = 0, born = 0; const particles = [];
    const draw = timestamp => {
      if (timestamp - last > 32) {
        last = timestamp; ctx.clearRect(0, 0, width, height);
        if (timestamp - born > 650) { born = timestamp; particles.push({ x: width * (.1 + Math.random() * .8), y: height * (.12 + Math.random() * .5), born: timestamp, color: colors[Math.floor(Math.random() * colors.length)] }); }
        for (let i = particles.length - 1; i >= 0; i--) { const age = (timestamp - particles[i].born) / 1700; if (age >= 1) { particles.splice(i, 1); continue; } const p = particles[i]; burst(p.x, p.y + age * age * 35, 8 + Math.sqrt(age) * 85, p.color, (1 - age) * .85); }
      }
      this._frame = requestAnimationFrame(draw);
    };
    this._frame = requestAnimationFrame(draw);
  }
}

if (!customElements.get('new-year-card')) customElements.define('new-year-card', NewYearCard);
window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === 'new-year-card')) window.customCards.push({ type: 'new-year-card', name: "New Year's Card", description: 'Aerial city view, localized countdown and New Year fireworks', preview: true });
