package soa.repo;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import soa.model.PaymentRecord;

@Repository
public interface PaymentRepo extends JpaRepository<PaymentRecord, Long> {

	Optional<PaymentRecord> findByTransactionId(String transactionId);

	List<PaymentRecord> findByBookingReferenceOrderByPaymentDateDesc(String bookingReference);

	List<PaymentRecord> findByContractorUsernameOrderByPaymentDateDesc(String contractorUsername);
}
