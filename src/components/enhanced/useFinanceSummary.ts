import { useEffect, useMemo, useState } from "react";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import type { NodeData } from "@/types/node";
import { hasDelimitedTag, normalizeFreeTag } from "@/utils/tagHelper";
import { calculateFinanceNodeValues } from "./financeUtils";
import { CURRENCY_SYMBOLS, useExchangeRates } from "./useExchangeRates";

/** 依目前顯示的節點彙總資產；幣別與是否排除免費機跟隨資產統計視窗的設定 */
export const useFinanceSummary = (nodes: NodeData[], enabled: boolean) => {
  const { enableFinanceWidget, freeTag } = useAppConfig();
  const { t } = useLocale();
  const [currency, setCurrency] = useState(
    () => localStorage.getItem("fin_currency") || "TWD"
  );
  const [excludeFree, setExcludeFree] = useState(() => {
    const stored = localStorage.getItem("fin_exclude_free");
    return stored === null ? true : stored === "true";
  });
  const { rates } = useExchangeRates(currency, enabled);
  const configuredFreeTag = normalizeFreeTag(freeTag);

  useEffect(() => {
    if (!enableFinanceWidget) return;

    const handleCurrencyChange = (event: Event) => {
      const next =
        (event as CustomEvent<string>).detail ||
        localStorage.getItem("fin_currency") ||
        "TWD";
      setCurrency(next);
    };
    const handleExcludeFreeChange = (event: Event) => {
      const next = (event as CustomEvent<boolean>).detail;
      setExcludeFree(
        typeof next === "boolean"
          ? next
          : localStorage.getItem("fin_exclude_free") !== "false"
      );
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === "fin_currency") {
        setCurrency(event.newValue || "TWD");
      }
      if (event.key === "fin_exclude_free") {
        setExcludeFree(event.newValue !== "false");
      }
    };

    window.addEventListener("finance-currency-change", handleCurrencyChange);
    window.addEventListener(
      "finance-exclude-free-change",
      handleExcludeFreeChange
    );
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(
        "finance-currency-change",
        handleCurrencyChange
      );
      window.removeEventListener(
        "finance-exclude-free-change",
        handleExcludeFreeChange
      );
      window.removeEventListener("storage", handleStorage);
    };
  }, [enableFinanceWidget]);

  const summary = useMemo(() => {
    let totalPrice = 0;
    let monthlyExpense = 0;
    let totalRemainingValue = 0;
    const specialCases: string[] = [];
    const now = new Date();

    if (!enabled) {
      return { totalPrice, monthlyExpense, totalRemainingValue, specialCases };
    }

    for (const node of nodes) {
      const isFreeTag = hasDelimitedTag(node.tags, configuredFreeTag);
      const values = calculateFinanceNodeValues(node, rates, now);

      if (values.isSpecialFree) {
        specialCases.push(
          `${node.name} (${t("enhanced.finance.freeChicken")})`
        );
      } else if (values.isLongTerm) {
        specialCases.push(
          `${node.name} (${t("enhanced.finance.longTermChicken")})`
        );
      } else if (isFreeTag && excludeFree) {
        specialCases.push(`${node.name} (${configuredFreeTag})`);
      }

      if (values.isSpecialFree || (excludeFree && isFreeTag)) continue;

      totalPrice += values.priceBase;
      monthlyExpense += values.monthlyExpense;
      totalRemainingValue += values.remainingValue;
    }

    return { totalPrice, monthlyExpense, totalRemainingValue, specialCases };
  }, [configuredFreeTag, enabled, excludeFree, nodes, rates, t]);

  return { ...summary, symbol: CURRENCY_SYMBOLS[currency] || currency };
};
