import type { GlossaryEntry, RuleBlock, ScreenTemplate } from '../types';
import { copySheet, makeId } from '../utils/layout';
import { createInitialTemplates } from './presets';

export const DEFAULT_SYSTEM = 'D&D 5e24';
export const systemLabel = (system?:string) => system === '' ? 'Без системы' : system ?? DEFAULT_SYSTEM;
export const systemKey = (name:string) => name.trim() === DEFAULT_SYSTEM ? undefined : name.trim();

interface Collection {
  name:string;
  system:string;
  cards: [string,string,string][];
  glossary: [string,string][];
}

export const collections: Collection[] = [
  {
    name:'Fate Core · Сцены и аспекты', system:'Fate Core',
    cards:[
      ['Четыре действия','Преодоление убирает препятствие. Создание преимущества открывает или добавляет аспект. Атака причиняет вред. Защита мешает атаке или созданию преимущества.','Сначала уточните цель героя. Похожее описание может соответствовать разным действиям.'],
      ['Исход проверки','Сравните итог с противодействием. Возможны провал, ничья, успех или успех со стилем. Для успеха со стилем нужно превосходство минимум в три ступени.','Цена успеха может добавить осложнение или лишить героя выгодной позиции.'],
      ['Аспекты','Когда аспект помогает, объясните его связь со сценой. За жетон судьбы или бесплатное применение можно перебросить кости либо прибавить 2 к результату.','Запишите аспекты места, которые видны персонажам, и отмечайте доступные бесплатные применения.'],
      ['Осложнения','Предложите осложнение, которое естественно следует из аспекта. Обсудите последствия. За принятие персонаж получает жетон судьбы, отказ обычно стоит жетон.','Осложнение должно менять ход событий. Оставьте игроку возможность обсудить формулировку.'],
    ],
    glossary:[
      ['Аспект','Короткая фраза, описывающая важный факт о герое, месте или ситуации.'],
      ['Успех со стилем','Итог превосходит противодействие на три ступени или больше. Конкретный эффект зависит от действия.'],
    ],
  },
  {
    name:'Расследование · Улики и свидетели', system:'',
    cards:[
      ['Первая улика','Опишите один предмет, который выбивается из привычной обстановки. Дайте заметить главное сразу. Более тщательный осмотр раскрывает причину или время события.','Какая деталь меняет первоначальный вывод?'],
      ['Свидетель','Определите, что свидетель видел лично, что слышал от других и что он боится признать. Дайте ему понятное условие для сотрудничества.','Верная деталь и ошибочный вывод могут сосуществовать.'],
      ['Связи','Для каждого важного вывода предусмотрите несколько путей. Предмет ведёт к месту, свидетель называет человека, запись уточняет время.','Если одна улика пропущена, используйте другой путь к следующей сцене.'],
      ['Давление','Покажите изменение обстановки. Кто-то заметает следы, покидает город или ищет защиты. Оставьте героям понятный выбор следующего шага.','Что произойдёт, если никто не вмешается?'],
    ],
    glossary:[['Улика','Наблюдаемый факт, который помогает сделать вывод или выбрать направление расследования.']],
  },
];

export function createCollection(pack?:Collection) {
  if (!pack) return { templates:createInitialTemplates().map(t=>({ ...copySheet(t), name:t.name })), customRules:[] };
  const customRules = pack.cards.map(([title,text,note]):RuleBlock => ({
    id:makeId('rule'), title, system:pack.system, isCustom:true, source:'Свой блок', categories:['gm-tools'],
    defaultSize:{w:3,h:2}, sections:[{type:'text',paragraphs:[text]}],
    detailedBack:{title:'Подсказка мастеру',paragraphs:[note]},
  }));
  const glossary=pack.glossary.map(([term,summary]):GlossaryEntry=>({
    id:makeId('term'),term,aliases:[term],summary,enTerm:'',category:'rule',
  }));
  const templates=(['digital','print'] as const).map((mode):ScreenTemplate=>({
    mode, id:makeId('sheet'), system:pack.system, name:pack.name, glossary,
    cols:6,rows:4,printFormat:'a4-landscape',themeId:'arcane-indigo',surfaceStyle:'parchment',
    blocks:customRules.map((rule,i)=>({instanceId:makeId('b'),ruleId:rule.id,x:i%2*3,y:i<2?0:2,w:3,h:2})),
    fillers:[],sealed:false,updatedAt:Date.now(),
  }));
  return {templates,customRules};
}
