export const MENU = [
  {
    id: 'fried-rice',
    name: 'Pork Fried Rice',
    zh: '叉烧炒饭',
    sizes: [['Pint', 7.5], ['Quart', 11.95]],
    text: 'Wok-tossed day-old rice with char siu pork, egg, peas, carrot and scallion.',
  },
  {
    id: 'lo-mein',
    name: 'Beef Lo Mein',
    zh: '牛肉捞面',
    sizes: [['Pint', 9.25], ['Quart', 14.5]],
    text: 'Chewy egg noodles in dark soy with seared flank steak, onion, carrot and sesame.',
  },
  {
    id: 'general-tso',
    name: "General Tso's Chicken",
    zh: '左宗棠鸡',
    sizes: [['Order', 15.95]],
    spice: '🌶️🌶️',
    text: 'Crisp chicken lacquered in a sweet, tangy chili glaze with steamed broccoli.',
  },
  {
    id: 'dumplings',
    name: 'Steamed Dumplings',
    zh: '猪肉蒸饺',
    sizes: [['Six', 8.95]],
    text: 'Hand-pleated pork and chive dumplings, steamed in bamboo with a black vinegar dip.',
  },
  {
    id: 'wonton-soup',
    name: 'Wonton Soup',
    zh: '云吞汤',
    sizes: [['Pint', 5.25], ['Quart', 8.5]],
    text: 'Pork and shrimp wontons in clear chicken broth with baby bok choy.',
  },
];

const money = (n) => `$${n.toFixed(2)}`;

export function buildMenu(list, onPick) {
  MENU.forEach((item, i) => {
    const li = document.createElement('li');
    const facts = item.sizes.map(([k, v]) => `<div><dt>${k}</dt><dd>${money(v)}</dd></div>`);
    if (item.spice) facts.push(`<div><dt>Heat</dt><dd aria-label="medium">${item.spice}</dd></div>`);
    li.innerHTML = `
      <button type="button" class="dish" aria-expanded="false">
        <span class="no">${i + 1}</span>
        <span class="name">${item.name}</span>
        <span class="price">${money(item.sizes[0][1])}</span>
        <span class="zh" lang="zh">${item.zh}</span>
      </button>
      <div class="more"><div><p>${item.text}</p><dl>${facts.join('')}</dl></div></div>`;
    li.querySelector('button').addEventListener('click', () => onPick(i));
    list.append(li);
  });

  return (selected) => {
    [...list.children].forEach((li, i) => {
      li.classList.toggle('on', i === selected);
      li.querySelector('button').setAttribute('aria-expanded', String(i === selected));
    });
    list.children[selected]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
}
