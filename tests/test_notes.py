"""Проверка сайта в браузере. В каждом тесте создаётся чистый профиль."""
import os
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright, expect

SITE = Path(__file__).resolve().parents[1] / "site"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class NotesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(SITE)))
        Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        cls.url = f"http://127.0.0.1:{server.server_port}/"
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.page = self.browser.new_page()
        self.addCleanup(self.page.close)
        self.page.set_default_timeout(5000)
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.goto(self.url)
        self.save = self.page.locator("form button")
        self.items = self.page.locator("li")
        expect(self.save).to_be_enabled()

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def add_note(self, title="Лабораторная № 2", text="Подготовить отчёт", group="Учёба"):
        self.page.fill("#title", title)
        self.page.fill("#body", text)
        self.page.select_option("#category", label=group)
        self.save.click()
        expect(self.page.get_by_role("heading", name=title, exact=True)).to_be_visible()

    def test_01_home(self):
        """TC-01. Открытие страницы и наличие заголовка"""
        heading = self.page.locator("h1")
        expect(heading).to_be_visible()
        self.assertTrue(heading.inner_text().strip())
        print("Заголовок страницы —", heading.inner_text(), flush=True)
        expect(self.page.locator("#empty")).to_be_visible()
        expect(self.save).to_have_text("Добавить заметку")

    def test_02_create(self):
        """TC-02. Добавление заметки и выбор категории"""
        self.add_note()
        expect(self.items).to_have_count(1)
        expect(self.items.locator("p")).to_have_text("Подготовить отчёт")
        expect(self.items.locator(".tag")).to_have_text("Учёба")
        expect(self.page.locator("#title")).to_have_value("")

    def test_03_reload(self):
        """TC-03. Сохранение после перезагрузки"""
        self.add_note()
        self.page.reload()
        expect(self.items.locator("h3")).to_have_text("Лабораторная № 2")
        expect(self.items.locator("p")).to_have_text("Подготовить отчёт")

    def test_04_validation(self):
        """TC-04. Отклонение пустого ввода и пробелов"""
        for title, body in [("", "Текст"), ("Тема", ""), ("   ", "Текст"), ("Тема", "   ")]:
            self.page.fill("#title", title)
            self.page.fill("#body", body)
            self.save.click()
            self.assertFalse(self.page.locator("form").evaluate("f => f.checkValidity()"))
        self.page.reload()
        expect(self.save).to_be_enabled()
        expect(self.items).to_have_count(0)

    def test_05_search(self):
        """TC-05. Поиск по заголовку и тексту без учёта регистра"""
        self.add_note()
        self.add_note("Список", "Купить ручку", "Личное")
        for query, title in [("ОТЧЁТ", "Лабораторная № 2"), ("спис", "Список")]:
            self.page.fill("#search", query)
            expect(self.items.locator("h3")).to_have_text([title])
        self.page.fill("#search", "несуществующее")
        expect(self.items).to_have_count(0)
        expect(self.page.locator("#status")).to_contain_text("Ничего не найдено")

    def test_06_filter(self):
        """TC-06. Фильтрация по категории и сброс фильтра"""
        self.add_note()
        self.add_note("Проект", "Сделать прототип", "Идеи")
        self.page.select_option("#filter", label="Идеи")
        expect(self.items.locator("h3")).to_have_text(["Проект"])
        self.page.select_option("#filter", label="Все категории")
        expect(self.items).to_have_count(2)

    def test_07_delete(self):
        """TC-07. Отмена и подтверждение удаления"""
        self.add_note()
        delete = self.items.get_by_role("button", name="Удалить")
        self.page.once("dialog", lambda dialog: dialog.dismiss())
        delete.click()
        expect(self.items).to_have_count(1)
        self.page.once("dialog", lambda dialog: dialog.accept())
        delete.click()
        expect(self.items).to_have_count(0)
        self.page.reload()
        expect(self.page.locator("#empty")).to_be_visible()
        expect(self.items).to_have_count(0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
