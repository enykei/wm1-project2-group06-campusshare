import { useUser } from '../context/UserContext';

export default function TransactionSummary({ transaction, detailed = false }) {
  const { activeUser, users } = useUser();
  const { providerId, consumerId, requestDetails, listingSnapshot, status, totalPrice } = transaction;
  const incoming = activeUser.id === providerId;
  const otherId = incoming ? consumerId : providerId;
  const other = users.find(user => user.id === otherId);
  return (
    <div className="txn-summary">
      <strong>{listingSnapshot.title}</strong>
      <span className="txn-badge">{status.replaceAll('_', ' ')}</span>
      {transaction.expired && <b>Expired</b>}
      {transaction.overdue && <b>Overdue</b>}
      <p>{incoming ? 'Consumer' : 'Provider'} · {other?.name ?? otherId}</p>
      <p>{requestDetails.startDate} – {requestDetails.endDate}</p>
      <p>Total · {(totalPrice / 100).toFixed(2)} AZN</p>
      {detailed && <>
        <p>Quantity · {transaction.quantity} at {(transaction.unitPrice / 100).toFixed(2)} AZN per day</p>
        <p>Collection · {listingSnapshot.collectionLocation ?? "Not specified"}</p>
        <p>Request ID · {transaction.id}</p>
        <p>Created · {new Date(transaction.createdAt).toLocaleString()}</p>
        <p>Last updated · {new Date(transaction.updatedAt).toLocaleString()}</p>
        {transaction.consumerNote && <p>Note · {transaction.consumerNote}</p>}
      </>}
    </div>
  );
}
