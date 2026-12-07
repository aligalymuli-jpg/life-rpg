import { useContext, useState } from "react";
import { GameContext } from "../context/GameContext";
import { LIMITS } from "../utils/validation";
import { motion, AnimatePresence } from "framer-motion";
import TutorialBanner from "../ui/TutorialBanner";
import { Icon } from "../ui/Icons";
import { SHOP_ITEMS as REWARD_TEMPLATES } from "../data/constants";

export default function Shop() {
  const {
    user,
    inventory,
    shopItems,
    buyItem,
    consumeItem,
    addShopItem,
    deleteShopItem,
    theme,
  } = useContext(GameContext);
  const [tab, setTab] = useState("shop");
  const [isAdding, setIsAdding] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPrice, setNewPrice] = useState(100);
  const [newIcon, setNewIcon] = useState("🎁");

  const isLight = theme === "light";
  const c = {
    bg: isLight ? "#F4F6F9" : "#0D0F12",
    card: isLight ? "#FFFFFF" : "#14171D",
    elevated: isLight ? "#F8FAFC" : "#1A1E26",
    text: isLight ? "#0F172A" : "#F1F5F9",
    muted: isLight ? "#64748B" : "#8B95A5",
    border: isLight ? "#E2E8F0" : "#222631",
    input: isLight ? "#F1F5F9" : "#0D0F12",
    amber: "#F59E0B",
    accent: "#10B981",
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !(Number(newPrice) >= 1)) return;
    addShopItem(newTitle, newDesc, newPrice, newIcon);
    setNewTitle("");
    setNewDesc("");
    setNewPrice(100);
    setNewIcon("🎁");
    setIsAdding(false);
  };

  const handleDelete = (id, title) => {
    const isSure = window.confirm(`Удалить награду "${title}" из магазина?`);
    if (isSure) deleteShopItem(id);
  };

  return (
    <div style={{ padding: "16px", maxWidth: "640px", margin: "0 auto" }}>
      <TutorialBanner
        pageId="shop"
        text="Трать золото на отдых без чувства вины. Покупки — в «Инвентаре»."
      />

      {/* ВЕРХНЯЯ ПАНЕЛЬ МАГАЗИНА */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          background: c.card,
          padding: "16px",
          borderRadius: "12px",
          border: `1px solid ${c.border}`,
          marginBottom: "12px",
        }}
      >
        <div>
          <div
            style={{
              fontSize: "11px",
              color: c.muted,
              fontWeight: "700",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            Золото: {user.gold}
          </div>
          <h3
            style={{
              margin: "2px 0 0 0",
              fontSize: "17px",
              color: c.text,
              fontWeight: "800",
            }}
          >
            Магазин
          </h3>
        </div>

        <div
          style={{
            background: c.elevated,
            padding: "8px 14px",
            borderRadius: "8px",
            border: `1px solid ${c.border}`,
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <Icon name="coin" size={16} color={c.amber} />
          <span
            style={{
              color: c.amber,
              fontSize: "15px",
              fontWeight: "800",
              fontFamily: "var(--font-mono)",
            }}
          >
            {user.gold}
          </span>
        </div>
      </div>

      {/* ПЕРЕКЛЮЧАТЕЛЬ: ВИТРИНА / ИНВЕНТАРЬ */}
      <div
        style={{
          display: "flex",
          gap: "4px",
          background: c.card,
          padding: "5px",
          borderRadius: "10px",
          border: `1px solid ${c.border}`,
          marginBottom: "14px",
        }}
      >
        <button
          onClick={() => setTab("shop")}
          style={{
            flex: 1,
            padding: "9px",
            borderRadius: "7px",
            border:
              tab === "shop"
                ? `1px solid ${c.border}`
                : "1px solid transparent",
            background: tab === "shop" ? c.elevated : "transparent",
            color: tab === "shop" ? c.text : c.muted,
            fontWeight: "700",
            fontSize: "12px",
            cursor: "pointer",
          }}
        >
          Витрина ({shopItems.length})
        </button>
        <button
          onClick={() => setTab("inventory")}
          style={{
            flex: 1,
            padding: "9px",
            borderRadius: "7px",
            border:
              tab === "inventory"
                ? `1px solid ${c.border}`
                : "1px solid transparent",
            background: tab === "inventory" ? c.elevated : "transparent",
            color: tab === "inventory" ? c.text : c.muted,
            fontWeight: "700",
            fontSize: "12px",
            cursor: "pointer",
          }}
        >
          Инвентарь ({inventory.length})
        </button>
      </div>

      <AnimatePresence mode="wait">
        {tab === "shop" && (
          <motion.div
            key="shop"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div style={{ marginBottom: "14px" }}>
              <button
                onClick={() => setIsAdding(!isAdding)}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: `1px dashed ${c.border}`,
                  background: c.card,
                  color: c.text,
                  fontWeight: "700",
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                {isAdding ? (
                  "Закрыть"
                ) : (
                  <>
                    <Icon name="plus" size={14} color={c.accent} /> Своя награда
                  </>
                )}
              </button>
            </div>

            <AnimatePresence>
              {isAdding && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleCreate}
                  style={{
                    background: c.card,
                    padding: "16px",
                    borderRadius: "12px",
                    border: `1px solid ${c.border}`,
                    marginBottom: "14px",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                      flexWrap: "wrap",
                      marginBottom: "10px",
                    }}
                  >
                    {REWARD_TEMPLATES.map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => {
                          setNewIcon(t.icon);
                          setNewTitle(t.title);
                          setNewDesc(t.desc);
                          setNewPrice(t.price);
                        }}
                        style={{
                          background: c.elevated,
                          border: `1px solid ${c.border}`,
                          color: c.text,
                          borderRadius: "999px",
                          padding: "5px 10px",
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        {t.icon} {t.title}
                      </button>
                    ))}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      marginBottom: "10px",
                    }}
                  >
                    <input
                      type="text"
                      placeholder="🎁"
                      value={newIcon}
                      onChange={(e) => setNewIcon(e.target.value)}
                      maxLength={2}
                      style={{
                        width: "46px",
                        padding: "10px",
                        borderRadius: "8px",
                        background: c.input,
                        border: `1px solid ${c.border}`,
                        color: c.text,
                        fontSize: "16px",
                        textAlign: "center",
                        outline: "none",
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Название награды (например: Заказать пиццу)"
                      value={newTitle}
                      maxLength={LIMITS.title}
                      onChange={(e) => setNewTitle(e.target.value)}
                      required
                      style={{
                        flex: 1,
                        padding: "10px 12px",
                        borderRadius: "8px",
                        background: c.input,
                        border: `1px solid ${c.border}`,
                        color: c.text,
                        fontSize: "13px",
                        outline: "none",
                      }}
                    />
                  </div>

                  <input
                    type="text"
                    placeholder="Краткое описание (необязательно)"
                    value={newDesc}
                    maxLength={LIMITS.desc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      background: c.input,
                      border: `1px solid ${c.border}`,
                      color: c.text,
                      fontSize: "13px",
                      marginBottom: "10px",
                      outline: "none",
                    }}
                  />

                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      alignItems: "center",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        background: c.input,
                        padding: "6px 12px",
                        borderRadius: "8px",
                        border: `1px solid ${c.border}`,
                      }}
                    >
                      <span
                        style={{
                          color: c.muted,
                          fontSize: "12px",
                          fontWeight: "700",
                        }}
                      >
                        Цена:
                      </span>
                      <input
                        type="number"
                        min="1"
                        max={LIMITS.price}
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        required
                        style={{
                          width: "64px",
                          padding: "4px",
                          background: "transparent",
                          border: "none",
                          color: c.amber,
                          fontSize: "14px",
                          fontWeight: "800",
                          outline: "none",
                        }}
                      />
                    </div>
                    <button
                      type="submit"
                      style={{
                        flex: 1,
                        padding: "10px",
                        background: c.accent,
                        color: "#0D0F12",
                        border: "none",
                        borderRadius: "8px",
                        fontWeight: "800",
                        fontSize: "13px",
                        cursor: "pointer",
                      }}
                    >
                      Сохранить
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {shopItems.length === 0 && !isAdding && (
              <div
                style={{
                  textAlign: "center",
                  padding: "24px 16px",
                  background: c.card,
                  borderRadius: "12px",
                  border: `1px dashed ${c.border}`,
                  color: c.muted,
                  fontSize: "13px",
                  marginBottom: "10px",
                }}
              >
                Придумай, чем порадовать себя за золото.
                <div style={{ marginTop: "12px" }}>
                  <button
                    type="button"
                    onClick={() =>
                      [...REWARD_TEMPLATES]
                        .reverse()
                        .forEach((t) =>
                          addShopItem(t.title, t.desc, t.price, t.icon),
                        )
                    }
                    style={{
                      background: "rgba(245, 158, 11, 0.14)",
                      color: c.amber,
                      border: "none",
                      borderRadius: "10px",
                      padding: "9px 14px",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Добавить готовые награды
                  </button>
                </div>
              </div>
            )}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                gap: "10px",
              }}
            >
              {shopItems.map((item) => {
                const canAfford = user.gold >= item.price;
                return (
                  <div
                    key={item.id}
                    style={{
                      position: "relative",
                      background: c.card,
                      padding: "16px",
                      borderRadius: "10px",
                      border: `1px solid ${c.border}`,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          marginBottom: "10px",
                        }}
                      >
                        <div
                          style={{
                            width: "40px",
                            height: "40px",
                            borderRadius: "8px",
                            background: c.elevated,
                            border: `1px solid ${c.border}`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "20px",
                          }}
                        >
                          {item.icon}
                        </div>
                        <button
                          onClick={() => handleDelete(item.id, item.title)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: c.muted,
                            cursor: "pointer",
                            padding: "2px",
                          }}
                        >
                          <Icon name="trash" size={14} color={c.muted} />
                        </button>
                      </div>

                      <h4
                        style={{
                          margin: "0 0 4px 0",
                          color: c.text,
                          fontSize: "14px",
                          fontWeight: "700",
                        }}
                      >
                        {item.title}
                      </h4>
                      <p
                        style={{
                          margin: "0 0 14px 0",
                          color: c.muted,
                          fontSize: "12px",
                          lineHeight: "1.35",
                        }}
                      >
                        {item.desc || "Личная награда"}
                      </p>
                    </div>

                    <button
                      onClick={() => buyItem(item)}
                      disabled={!canAfford}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: "7px",
                        fontWeight: "800",
                        fontSize: "12px",
                        cursor: canAfford ? "pointer" : "default",
                        background: canAfford ? c.amber : c.elevated,
                        color: canAfford ? "#0D0F12" : c.muted,
                        border: canAfford ? "none" : `1px solid ${c.border}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "5px",
                      }}
                    >
                      <Icon
                        name="coin"
                        size={13}
                        color={canAfford ? "#0D0F12" : c.muted}
                      />
                      {item.price} • {canAfford ? "Купить" : "Не хватает"}
                    </button>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {tab === "inventory" && (
          <motion.div
            key="inventory"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            style={{ display: "flex", flexDirection: "column", gap: "8px" }}
          >
            {inventory.length === 0 ? (
              <div
                style={{
                  background: c.card,
                  padding: "28px",
                  borderRadius: "10px",
                  textAlign: "center",
                  border: `1px dashed ${c.border}`,
                  color: c.muted,
                  fontSize: "13px",
                }}
              >
                Инвентарь пуст. Купленные награды появятся здесь.
              </div>
            ) : (
              inventory.map((item) => (
                <div
                  key={item.instanceId}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    background: c.card,
                    padding: "12px 16px",
                    borderRadius: "10px",
                    border: `1px solid ${c.border}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <span style={{ fontSize: "20px" }}>{item.icon}</span>
                    <div>
                      <div
                        style={{
                          color: c.text,
                          fontSize: "14px",
                          fontWeight: "700",
                        }}
                      >
                        {item.title}
                      </div>
                      {item.desc && (
                        <div style={{ color: c.muted, fontSize: "11px" }}>
                          {item.desc}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => consumeItem(item.instanceId)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "7px",
                      cursor: "pointer",
                      fontWeight: "800",
                      fontSize: "12px",
                      background: c.accent,
                      color: "#0D0F12",
                      border: "none",
                    }}
                  >
                    Активировать
                  </button>
                </div>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
