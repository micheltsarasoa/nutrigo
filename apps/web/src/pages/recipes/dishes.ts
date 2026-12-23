import type { Dish } from "@nutrigo/shared";

/** The dishes to draw, each with its usual colours (--f-* in prototype.css). */
export const DISH_CHOICES: Record<Dish, { name: string; colours: string }> = {
  bowl: { name: "Bowl", colours: "lentil herb cream" },
  soup: { name: "Soup", colours: "pumpkin cream herb" },
  salad: { name: "Salad", colours: "tomato yolk leaf" },
  buddha: { name: "Buddha bowl", colours: "grain cream avocado" },
  plate: { name: "Plate", colours: "meat pumpkin leaf" },
  pie: { name: "Tart", colours: "cream leaf crust" },
  galette: { name: "Galette", colours: "bread yolk salmon" },
  pasta: { name: "Pasta", colours: "grain tomato cream" },
  stew: { name: "Stew", colours: "meat pumpkin herb" },
  gratin: { name: "Gratin", colours: "cream crust herb" },
  toast: { name: "Toast", colours: "avocado yolk herb" },
  omelette: { name: "Omelette", colours: "yolk crust herb" },
  pan: { name: "Pan", colours: "tomato yolk herb" },
  snack: { name: "Snack", colours: "tomato bread leaf" },
  balls: { name: "Bites", colours: "choc cream bread" },
  jar: { name: "Jar", colours: "cream grain yolk" },
  stack: { name: "Pancakes", colours: "bread berry yolk" },
};

/** For the main colour. */
export const COLOUR_CHOICES = {
  tomato: "Tomato",
  pumpkin: "Pumpkin",
  lentil: "Lentil",
  yolk: "Yolk",
  salmon: "Salmon",
  meat: "Meat",
  leaf: "Leaf",
  avocado: "Avocado",
  berry: "Berry",
  choc: "Chocolate",
  bread: "Bread",
  grain: "Grain",
  cream: "Cream",
  white: "White",
};
