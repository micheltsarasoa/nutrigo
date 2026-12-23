import type { Category } from "@nutrigo/shared";
import styles from "./category.module.css";

type CategoryInfo = {
  key: Category;
  name: string;
  aisle: string;
  /** On the receipt. */
  short: string;
  /** Sets the colours --vc, --cb and --ci. */
  colour: string;
};

/** In the order of the shop. */
export const CATEGORIES: CategoryInfo[] = [
  {
    key: "veggies",
    name: "Veggies",
    aisle: "Produce · vegetables",
    short: "Vegetables",
    colour: styles.kVeggies!,
  },
  {
    key: "fruits",
    name: "Fruits",
    aisle: "Produce · fruit",
    short: "Fruit",
    colour: styles.kFruits!,
  },
  {
    key: "grains",
    name: "Grains",
    aisle: "Bakery & grains",
    short: "Bakery & grains",
    colour: styles.kGrains!,
  },
  {
    key: "protein",
    name: "Protein",
    aisle: "Butcher, fish & eggs",
    short: "Meat, fish, eggs",
    colour: styles.kProtein!,
  },
  {
    key: "dairy",
    name: "Dairy",
    aisle: "Dairy & cheese",
    short: "Dairy",
    colour: styles.kDairy!,
  },
  {
    key: "others",
    name: "Others",
    aisle: "Pantry & household",
    short: "Pantry & home",
    colour: styles.kOthers!,
  },
];

export const categoryInfo = (key: Category) =>
  CATEGORIES.find((category) => category.key === key)!;
