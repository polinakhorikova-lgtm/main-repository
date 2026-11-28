import { ArrowRight, Box, Check, FileImage, Ruler, Wallet } from "lucide-react";
import "./landing.css";

export default function Landing({ onStart }: { onStart: () => void }) {
  return (
    <div className="landing" id="top">
      <a className="landing-skip" href="#landing-main">К содержанию</a>
      <header className="landing-nav">
        <a className="landing-logo" href="#top" aria-label="Форма, в начало">
          <span>ф</span>форма.
        </a>
        <nav aria-label="Основная навигация">
          <a href="#workflow">Как работает</a>
          <a href="#result">Результат</a>
        </nav>
        <button className="landing-button" onClick={onStart}>Создать план</button>
      </header>

      <main id="landing-main">
        <section className="landing-hero" data-enter aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="landing-kicker">PDF, JPG и PNG</p>
            <h1 id="landing-title">Планировщик комнаты и мебели</h1>
            <p className="landing-lead">
              Загрузите план, добавьте свою мебель и проверьте расстановку до покупки. Размеры, проходы и бюджет остаются в одном проекте.
            </p>
            <button className="landing-button landing-button-large" onClick={onStart}>
              Создать план <ArrowRight />
            </button>
          </div>

          <div className="product-window" role="img" aria-label="План комнаты с мебелью, проверкой проходов и бюджетом">
            <div className="product-window-bar">
              <span className="window-mark">ф</span>
              <span>Гостиная</span>
              <small>Сохранено локально</small>
            </div>
            <div className="product-window-body">
              <aside className="product-tools">
                <b>Объекты</b>
                <span className="tool-row"><i className="tool-sofa" />Диван</span>
                <span className="tool-row"><i className="tool-table" />Стол</span>
                <span className="tool-row"><i className="tool-cabinet" />Шкаф</span>
                <div className="tool-info"><Ruler />420 × 340 см</div>
              </aside>
              <div className="product-plan">
                <div className="plan-room">
                  <span className="plan-window" />
                  <span className="plan-door" />
                  <span className="plan-sofa">Диван</span>
                  <span className="plan-table">Стол</span>
                  <span className="plan-cabinet">Шкаф</span>
                  <span className="plan-path">проход 82 см</span>
                </div>
              </div>
              <aside className="product-budget">
                <small>Смета</small>
                <strong>49 845 ₽</strong>
                <span>из 80 000 ₽</span>
                <div className="budget-line"><i /></div>
                <p><Check /> Проходы свободны</p>
                <p><Check /> В рамках бюджета</p>
              </aside>
            </div>
          </div>
        </section>

        <section className="landing-workflow" id="workflow" data-moment="pinned-chapters" aria-labelledby="workflow-title">
          <div className="landing-wrap">
            <div className="workflow-copy">
              <h2 id="workflow-title">Комната, мебель, бюджет</h2>
              <p>Каждый этап оставляет проверяемые данные, которые можно изменить вручную.</p>
              <ol>
                <li><span>01</span><div><b>Загрузите комнату</b><p>Импортируйте чертёж или задайте размеры в сантиметрах.</p></div></li>
                <li><span>02</span><div><b>Добавьте мебель</b><p>Укажите существующие предметы и позиции к покупке.</p></div></li>
                <li><span>03</span><div><b>Проверьте результат</b><p>Получите план, предупреждения и смету.</p></div></li>
              </ol>
            </div>
            <div className="workflow-visual" aria-label="Этапы проекта комнаты">
              <div className="workflow-card card-plan"><FileImage /><span>room-plan.pdf</span><b>Масштаб подтверждён</b></div>
              <div className="workflow-card card-size"><Box /><span>Диван</span><b>210 × 90 × 82 см</b></div>
              <div className="workflow-card card-total"><Wallet /><span>Итог</span><b>49 845 ₽</b></div>
            </div>
          </div>
        </section>

        <section className="landing-result" id="result" aria-labelledby="result-title">
          <div className="landing-wrap result-grid">
            <h2 id="result-title">Один проект для плана и закупки</h2>
            <p>Сохраните расстановку, выгрузите смету и вернитесь к проекту на этом устройстве.</p>
            <button className="landing-button landing-button-inverse" onClick={onStart}>
              Создать план <ArrowRight />
            </button>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <a className="landing-logo" href="#top"><span>ф</span>форма.</a>
        <p>Планировка комнаты и расчёт мебели</p>
      </footer>
    </div>
  );
}
