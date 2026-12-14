import React from "react";
import "./StatusCards.scss";
import { useSelector } from "react-redux";

const StatusCards = () => {
  const { stats } = useSelector((state) => state.wardAndBedManagement);

  const cards = [
    {
      id: 1,
      title: "Total Wards",
      value: stats?.totalWards || 0,
    },
    {
      id: 2,
      title: "Total Available Beds",
      value: stats?.availableBeds || 0,
    },
    {
      id: 3,
      title: "Total Occupied Beds",
      value: stats?.occupiedBeds || 0,
    },
    {
      id: 4,
      title: "Total Blocked Beds",
      value: stats?.blockedBeds || 0,
    },
  ];

  return (
    <div className="status-cards-container">
      {cards.map((card) => (
        <div key={card.id} className="status-card">
          <div className="status-card-header">
            <p className="status-card-title">{card.title}</p>
          </div>
          <p className="status-card-value">{card.value}</p>
        </div>
      ))}
    </div>
  );
};

export default React.memo(StatusCards);
