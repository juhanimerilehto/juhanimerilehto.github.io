// The records and links are ordinary HTML. Search, navigation and copying are optional.
const search = document.querySelector('#query');
const evidence = document.querySelector('#evidence');
const tools = document.querySelector('.tools');
const platforms = document.querySelector('#platforms');
const mobile = document.querySelector('#mobile-platform');
const matches = document.querySelector('#matches');
const filters = document.querySelector('.filters');
const topics = [...filters.querySelectorAll('button')];

function normalize(value) {
    return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const groups = [...document.querySelectorAll('details.platform')].map(panel => {
    const heading = panel.querySelector('h2 span').textContent;
    const tally = panel.querySelector('h2 small');
    // A platform summary may mention several collections. Index only the one each row belongs to.
    const meta = panel.querySelector('.meta');
    const shared = panel.querySelector('.collection') ? meta.querySelector('time')?.textContent : meta.textContent;
    const context = [heading, panel.dataset.label, panel.dataset.keywords, shared];
    const records = [...panel.querySelectorAll('li')].map(row => {
        const collection = row.closest('.collection')?.querySelector('summary')?.textContent.split(' (')[0];
        const kind = collection?.split(' ')[0];
        const topic = topics.find(button => button.dataset.filter === row.dataset.topic);
        const badge = Boolean(row.closest('.credentials') && row.querySelector('img'));
        const text = normalize([...context, badge ? 'digital badges' : '', collection, kind && kind + 's', topic?.textContent, row.dataset.keywords,
            row.querySelector('strong').textContent, row.querySelector('.focus, .note')?.textContent].join(' '));
        return {
            row, text: ' ' + text,
            badge,
            issuer: Boolean(row.querySelector('[data-issuer]')),
            pdf: Boolean(row.querySelector('[data-pdf]'))
        };
    });
    return {panel, records, tally, caption: tally.textContent, initiallyOpen: panel.open};
});

const total = groups.reduce((sum, group) => sum + group.records.length, 0);
let active = 'all';
let topic = 'all';

function addPlatform(id, name, size) {
    const link = document.createElement('a');
    link.href = '#' + id;
    link.textContent = name;
    const count = document.createElement('span');
    count.textContent = size;
    link.append(count);
    platforms.append(link);
    const option = new Option(name + ' (' + size + ')', id);
    mobile.add(option);
    return value => {
        count.textContent = value;
        option.textContent = name + ' (' + value + ')';
        link.setAttribute('aria-current', String(id === active));
    };
}

const updateAll = addPlatform('all', 'All platforms', total);
for (const group of groups) {
    group.update = addPlatform(group.panel.id, group.panel.dataset.label, group.records.length);
}

function showRecord(record, words, mode) {
    if (mode === 'badge' && !record.badge) return false;
    if (mode === 'issuer' && !record.issuer) return false;
    if (mode === 'pdf' && !record.pdf) return false;
    if (mode === 'listing' && (record.issuer || record.pdf)) return false;
    // Match short terms like AI or IOC at word boundaries, not in the middle of a word.
    return words.every(word => record.text.includes(word.length <= 3 ? ' ' + word : word));
}

function render() {
    const words = normalize(search.value).split(' ').filter(Boolean);
    const narrowed = words.length > 0 || evidence.value !== 'all';
    let all = 0;
    let visible = 0;
    for (const group of groups) {
        const {panel, records, tally, caption} = group;
        let found = 0;
        let available = 0;
        for (const record of records) {
            const eligible = showRecord(record, words, evidence.value);
            if (eligible) available++;
            const category = record.row.dataset.topic;
            record.row.hidden = !eligible || (topic !== 'all' && category && category !== topic);
            if (!record.row.hidden) found++;
        }
        group.update(available);
        all += available;
        const selected = active === panel.id;
        panel.hidden = !found || (active !== 'all' && !selected);
        if (!panel.hidden) visible += found;
        panel.open = !panel.hidden && (selected || narrowed || group.initiallyOpen);
        tally.textContent = found === records.length ? caption : found + ' of ' + caption;
        for (const subset of panel.querySelectorAll('.collection')) {
            const count = subset.querySelectorAll('li:not([hidden])').length;
            subset.hidden = !count;
            subset.querySelector('summary span').textContent = '(' + count + ')';
            subset.open = Boolean(count) && (words.length > 0 || subset === panel.querySelector('.collection'));
        }
    }
    updateAll(all);
    mobile.value = active;
    matches.textContent = narrowed || !visible ? visible + ' of ' + total + ' records' : '';
    document.querySelector('#empty').hidden = visible !== 0;
    filters.hidden = words.length > 0;
    for (const button of topics) button.setAttribute('aria-pressed', String(button.dataset.filter === topic));
}

function selectPlatform(id, push = false) {
    active = groups.some(group => group.panel.id === id) ? id : 'all';
    topic = 'all';
    if (push && location.hash !== '#' + active) {
        history.pushState(null, '', active === 'all' ? location.pathname : '#' + active);
    }
    render();
    if (push && tools.getBoundingClientRect().top < 0) tools.scrollIntoView();
}

platforms.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectPlatform(link.hash.slice(1), true);
});
mobile.addEventListener('change', () => selectPlatform(mobile.value, true));
window.addEventListener('hashchange', () => {
    if (location.hash !== '#top') selectPlatform(location.hash.slice(1));
});
for (const field of [search, evidence]) {
    field.addEventListener('input', () => { topic = 'all'; render(); });
}
for (const button of topics) {
    button.addEventListener('click', () => { topic = button.dataset.filter; render(); });
}
document.querySelector('#reset').addEventListener('click', () => {
    search.value = '';
    evidence.value = 'all';
    selectPlatform('all', true);
    search.focus();
});

const copy = document.querySelector('#copy-id');
if (navigator.clipboard?.writeText) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
        const number = document.querySelector('#issue-number');
        try {
            await navigator.clipboard.writeText(number.textContent);
            copy.textContent = 'Copied';
        } catch {
            window.getSelection().selectAllChildren(number);
            copy.textContent = 'Copy selected text';
        }
        setTimeout(() => { copy.textContent = 'Copy number'; }, 2500);
    });
}

selectPlatform(location.hash.slice(1));
tools.hidden = false;
platforms.parentElement.hidden = false;
