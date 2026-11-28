package soa;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Test;

import soa.model.Notification;

class NotificationserviceApplicationTests {

	@Test
	void testNotificationCreation() {
		Notification n = new Notification(
			"contractor_user",
			"BA-RENT-83921",
			1L,
			"CAT 320 Hydraulic Excavator",
			"READY_FOR_DISPATCH",
			"Equipment Ready for Dispatch",
			"Equipment is scheduled and ready for site dispatch",
			"UNREAD",
			"2026-11-28 20:00:00"
		);

		assertNotNull(n);
		assertEquals("contractor_user", n.getRecipientUsername());
		assertEquals("READY_FOR_DISPATCH", n.getNotificationType());
		assertEquals("UNREAD", n.getStatus());
	}
}
