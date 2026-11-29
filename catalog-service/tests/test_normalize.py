import unittest

from forma_catalog import normalize


class NormalizeTests(unittest.TestCase):
    def test_material(self):
        self.assertEqual(normalize.material("ЛДСП 16 мм"), "ЛДСП")
        self.assertEqual(normalize.material("массив дуба"), "Массив")
        self.assertEqual(normalize.material("экокожа"), "Кожа")
        self.assertEqual(normalize.material(""), "")

    def test_availability(self):
        self.assertEqual(normalize.availability("В наличии"), "in_stock")
        self.assertEqual(normalize.availability("Нет в наличии"), "out_of_stock")
        self.assertEqual(normalize.availability("под заказ"), "preorder")
        self.assertEqual(normalize.availability(""), "unknown")

    def test_condition_and_acquisition(self):
        self.assertEqual(normalize.condition("б/у"), "used")
        self.assertEqual(normalize.condition("Новая"), "new")
        self.assertEqual(normalize.acquisition("Тендер"), "procurement")
        self.assertEqual(normalize.acquisition("Авито"), "retail")

    def test_numbers(self):
        self.assertEqual(normalize.number("12 900,50 ₽"), 12900.5)
        self.assertEqual(normalize.number(42900), 42900.0)
        self.assertIsNone(normalize.number(""))

    def test_dims(self):
        self.assertEqual(normalize.dims("210x90x82 см"), (210.0, 90.0, 82.0))
        self.assertEqual(normalize.dims("50 × 50"), (50.0, 50.0, 0.0))
        self.assertIsNone(normalize.dims("диван"))

    def test_keys_ignore_case_and_quotes(self):
        self.assertEqual(normalize.product_key("Диван «Осло»"), normalize.product_key("диван осло"))


if __name__ == "__main__":
    unittest.main()
