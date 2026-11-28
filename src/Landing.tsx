import { ArrowUpRight, Armchair, Box, Layers3, Ruler, SlidersHorizontal } from "lucide-react";
import "./landing.css";

export default function Landing({ onStart }: { onStart: () => void }) {
  return <div className="forma-cover">
    <main className="folio">
      <section className="cover-grid" aria-label="Планировщик интерьера">
        <article className="lead-tile" data-enter>
          <b className="mast"><Layers3/> ФОРМА</b>
          <h1>Ваша комната.<br/>Ваша расстановка.</h1>
          <div className="draft-grid" aria-hidden="true"/>
          <button className="start-tab" onClick={onStart}>Создать план <ArrowUpRight/></button>
        </article>
        <a className="side-photo" href="#method"><span>О проекте</span><strong>От размеров комнаты<br/>до списка покупок</strong></a>
        <button className="side-model" onClick={onStart}><Armchair aria-hidden="true"/><strong>Открыть<br/>планировщик</strong><ArrowUpRight/></button>
      </section>
      <section id="method" className="method" aria-label="Как работает Форма">
        <article><Ruler/><h2>Задайте размеры</h2><p>Загрузите чертёж или обведите комнату вручную.</p></article>
        <article><Box/><h2>Расставьте мебель</h2><p>Проверьте, как встанет диван и сколько места останется для прохода.</p></article>
        <article><SlidersHorizontal/><h2>Сверьте бюджет</h2><p>Соберите покупки в смету и сохраните результат.</p></article>
      </section>
      <section className="capabilities"><h2>Что есть в мастерской</h2><ul>{["План квартиры","Размеры комнаты","Своя мебель","Витрина","Проверка проходов","Смета"].map(name=><li key={name}>{name}</li>)}</ul></section>
    </main>
  </div>;
}
