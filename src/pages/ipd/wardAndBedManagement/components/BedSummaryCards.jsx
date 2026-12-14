import React from "react";
import "./BedSummaryCards.scss";

const BedSummaryCards = ({ summary }) => {
  const cards = [
    {
      id: 1,
      title: "Total Beds",
      value: summary?.totalBeds || 0,
    },
    {
      id: 2,
      title: "Available Beds",
      value: summary?.availableBeds || 0,
    },
    {
      id: 3,
      title: "Occupied Bed",
      value: summary?.occupiedBeds || 0,
    },
    {
      id: 4,
      title: "Blocked Bed",
      value: summary?.blockedBeds || 0,
    },
  ];

  return (
    <div className="bed-summary-cards-container">
      {cards.map((card) => (
        <div key={card.id} className="bed-summary-card">
          <p className="bed-summary-card-title">{card.title}</p>
          <p className="bed-summary-card-value">{card.value}</p>
        </div>
      ))}
    </div>
  );
};

export default React.memo(BedSummaryCards);
