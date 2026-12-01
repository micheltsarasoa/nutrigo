"""Print the Ciqual 2025 INSERT statements for the local catalogue migration.

Run with the official XLSX from https://doi.org/10.57745/RDMHWY and openpyxl.
Source: Anses, Table de composition nutritionnelle des aliments Ciqual 2025,
Licence Ouverte Etalab 2.0. Select and normalize fields for NutriGo.
"""

import sys
import unicodedata
from itertools import batched

import openpyxl


def fold(value):
    value = unicodedata.normalize("NFD", value.lower())
    return "".join(ch for ch in value if not unicodedata.combining(ch)).replace("œ", "oe")


def number(value):
    try:
        return float(str(value).replace(",", "."))
    except ValueError:
        return None


def quote(value):
    if value is None:
        return "NULL"
    if isinstance(value, float):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


book = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
rows = book["composition nutritionnelle"].iter_rows(min_row=2, values_only=True)
categories = {"02": "veggies", "03": "grains", "04": "protein", "05": "dairy"}
columns = (
    "external_id, name, search_name, category, kcal_100g, carbs_100g, "
    "protein_100g, fat_100g, fibre_100g, sugars_100g, sodium_mg_100g"
)

for batch in batched(rows, 400):
    values = []
    for row in batch:
        name = " ".join(row[7].split())
        category = "fruits" if row[1] == "0204" else categories.get(row[0], "others")
        nutrients = tuple(number(row[i]) for i in (10, 16, 14, 17, 26, 18, 60))
        value = (row[6], name, fold(name), category, *nutrients)
        values.append("(" + ", ".join(map(quote, value)) + ")")
    print("--> statement-breakpoint")
    print("INSERT INTO ciqual_food (" + columns + ") VALUES\n" + ",\n".join(values) + ";")
